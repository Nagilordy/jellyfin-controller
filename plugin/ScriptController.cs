using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Jellyfin.Plugin.Controller;

/// <summary>
/// Serves controller.js at /JellyfinController/controller.js.
/// Open to everyone, because the login page loads it too.
/// </summary>
[ApiController]
[Route("JellyfinController")]
public class ScriptController : ControllerBase
{
    [HttpGet("controller.js")]
    [AllowAnonymous]
    [Produces("application/javascript")]
    public ActionResult GetScript()
    {
        using var stream = typeof(ScriptController).Assembly.GetManifestResourceStream("controller.js");
        if (stream is null)
        {
            return NotFound();
        }

        using var reader = new StreamReader(stream);
        // The page asks for it with the plugin version in the address,
        // so a new version is fetched as soon as the plugin is updated.
        Response.Headers["Cache-Control"] = "public, max-age=86400";
        return Content(reader.ReadToEnd(), "application/javascript");
    }
}
