using MediaBrowser.Common.Configuration;
using MediaBrowser.Common.Plugins;
using MediaBrowser.Model.Plugins;
using MediaBrowser.Model.Serialization;

namespace Jellyfin.Plugin.Controller;

/// <summary>
/// The plugin itself: its name and ID as Jellyfin shows them in the Dashboard.
/// </summary>
public class Plugin : BasePlugin<PluginConfiguration>
{
    public Plugin(IApplicationPaths applicationPaths, IXmlSerializer xmlSerializer)
        : base(applicationPaths, xmlSerializer)
    {
    }

    public override string Name => "Controller Support";

    public override Guid Id => Guid.Parse("11ee9c0c-b5d6-4449-9552-f7ebc1511926");

    public override string Description => "Full controller support for the Jellyfin web app.";
}

/// <summary>
/// Settings saved by Jellyfin. Empty for now; a settings page can add options here later.
/// </summary>
public class PluginConfiguration : BasePluginConfiguration
{
}
