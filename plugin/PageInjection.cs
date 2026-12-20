using System.Text;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.Controller;

/// <summary>
/// Adds a script tag for controller.js to Jellyfin's web page (index.html)
/// as the server sends it, so nothing on disk is changed and no other plugin is needed.
/// </summary>
public class PageInjection : IStartupFilter
{
    private const string ScriptPath = "/JellyfinController/controller.js";

    private static readonly string Version =
        typeof(PageInjection).Assembly.GetName().Version?.ToString() ?? "1";

    private readonly ILogger<PageInjection> _logger;

    public PageInjection(ILogger<PageInjection> logger)
    {
        _logger = logger;
    }

    public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next)
    {
        return app =>
        {
            app.Use(AddScriptAsync);
            next(app);
        };
    }

    private async Task AddScriptAsync(HttpContext context, Func<Task> nextStep)
    {
        if (!IsWebPage(context.Request))
        {
            await nextStep().ConfigureAwait(false);
            return;
        }

        // Ask for the page uncompressed, so the tag can be added as plain text.
        context.Request.Headers.Remove("Accept-Encoding");

        var realBody = context.Response.Body;
        using var buffer = new MemoryStream();
        context.Response.Body = buffer;
        try
        {
            await nextStep().ConfigureAwait(false);
        }
        finally
        {
            context.Response.Body = realBody;
        }

        buffer.Seek(0, SeekOrigin.Begin);
        var isHtml = (context.Response.ContentType ?? string.Empty).Contains("html", StringComparison.OrdinalIgnoreCase);
        var isEncoded = !string.IsNullOrWhiteSpace(context.Response.Headers.ContentEncoding.ToString());
        if (!isHtml || isEncoded)
        {
            // Not the page, or still compressed: pass it on untouched.
            await buffer.CopyToAsync(realBody).ConfigureAwait(false);
            return;
        }

        var html = Encoding.UTF8.GetString(buffer.ToArray());
        if (html.Contains(ScriptPath, StringComparison.Ordinal))
        {
            await realBody.WriteAsync(buffer.ToArray()).ConfigureAwait(false);
            return;
        }

        var prefix = context.Request.PathBase.HasValue ? context.Request.PathBase.Value!.TrimEnd('/') : string.Empty;
        var tag = $"<script src=\"{prefix}{ScriptPath}?v={Version}\" defer></script>";
        var end = html.LastIndexOf("</body>", StringComparison.OrdinalIgnoreCase);
        html = end < 0 ? html + tag : html.Insert(end, tag);

        var bytes = Encoding.UTF8.GetBytes(html);
        context.Response.ContentLength = bytes.Length;
        // Make browsers fetch the page again, so the tag shows up right after installing.
        context.Response.Headers.CacheControl = "no-cache, no-store, must-revalidate";
        await realBody.WriteAsync(bytes).ConfigureAwait(false);
        _logger.LogDebug("[Controller] script added to {Path}", context.Request.Path);
    }

    private static bool IsWebPage(HttpRequest request)
    {
        if (!HttpMethods.IsGet(request.Method))
        {
            return false;
        }

        var path = request.Path.Value ?? string.Empty;
        return path == "/"
            || path.EndsWith("/web", StringComparison.OrdinalIgnoreCase)
            || path.EndsWith("/web/", StringComparison.OrdinalIgnoreCase)
            || path.EndsWith("/web/index.html", StringComparison.OrdinalIgnoreCase);
    }
}
