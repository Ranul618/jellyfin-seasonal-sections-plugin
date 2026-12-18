using MediaBrowser.Model.Plugins;

namespace Jellyfin.Plugin.Seasonal;

/// <summary>One season: when it runs, what the row is called and what goes in it.</summary>
public class SeasonConfig
{
    public string Id { get; set; } = string.Empty;

    /// <summary>Short name, e.g. "Christmas". Used when a title is left empty and for {season}.</summary>
    public string Name { get; set; } = string.Empty;

    public bool Enabled { get; set; } = true;

    public int StartMonth { get; set; } = 1;

    public int StartDay { get; set; } = 1;

    public int EndMonth { get; set; } = 1;

    public int EndDay { get; set; } = 1;

    /// <summary>"both" (one mixed row), "movies", "shows" or "separate" (two rows).</summary>
    public string Layout { get; set; } = "both";

    public string TitleBoth { get; set; } = string.Empty;

    public string TitleMovies { get; set; } = string.Empty;

    public string TitleShows { get; set; } = string.Empty;

    /// <summary>Comma separated words. Matched against titles, tags and genres.</summary>
    public string Keywords { get; set; } = string.Empty;
}

/// <summary>Server-wide settings. Only administrators can change them.</summary>
public class PluginConfiguration : BasePluginConfiguration
{
    public bool Enabled { get; set; } = true;

    /// <summary>"top", "middle" (after Continue Watching / Next Up) or "bottom".</summary>
    public string Position { get; set; } = "middle";

    public int MaxItems { get; set; } = 20;

    // An array, not a List, so saved settings replace these defaults instead of adding to them.
    public SeasonConfig[] Seasons { get; set; } = CreateDefaultSeasons();

    public static SeasonConfig[] CreateDefaultSeasons()
    {
        return new[]
        {
            new SeasonConfig
            {
                Id = "christmas", Name = "Christmas", StartMonth = 12, StartDay = 1, EndMonth = 12, EndDay = 26,
                TitleBoth = "Christmas Magic", TitleMovies = "Christmas Movies", TitleShows = "Christmas Shows",
                Keywords = "christmas, xmas, santa claus, holiday, grinch, nutcracker"
            },
            new SeasonConfig
            {
                Id = "newyear", Name = "New Year", StartMonth = 12, StartDay = 27, EndMonth = 1, EndDay = 3,
                TitleBoth = "Ring in the New Year", TitleMovies = "New Year Movies", TitleShows = "New Year Shows",
                Keywords = "new year, new year's eve, new years eve, countdown"
            },
            new SeasonConfig
            {
                Id = "valentines", Name = "Valentine's Day", StartMonth = 2, StartDay = 1, EndMonth = 2, EndDay = 14,
                TitleBoth = "Love Is in the Air", TitleMovies = "Romantic Movies", TitleShows = "Romantic Shows",
                Keywords = "valentine, valentine's day, valentines day, romance, love story"
            },
            new SeasonConfig
            {
                Id = "easter", Name = "Easter", StartMonth = 3, StartDay = 28, EndMonth = 4, EndDay = 24,
                TitleBoth = "Easter Time", TitleMovies = "Easter Movies", TitleShows = "Easter Shows",
                Keywords = "easter, easter bunny, egg hunt"
            },
            new SeasonConfig
            {
                Id = "halloween", Name = "Halloween", StartMonth = 10, StartDay = 1, EndMonth = 10, EndDay = 31,
                TitleBoth = "Spooky Season", TitleMovies = "Halloween Movies", TitleShows = "Halloween Shows",
                Keywords = "halloween, haunted, witch, vampire, zombie, ghost, pumpkin, trick or treat"
            },
            new SeasonConfig
            {
                Id = "thanksgiving", Name = "Thanksgiving", Enabled = false, StartMonth = 11, StartDay = 15, EndMonth = 11, EndDay = 30,
                TitleBoth = "Thanksgiving Feast", TitleMovies = "Thanksgiving Movies", TitleShows = "Thanksgiving Shows",
                Keywords = "thanksgiving, turkey, pilgrim"
            }
        };
    }
}
