using System.Text.Json;
using HistoryEngine.Core;
using HistoryEngine.Entities;
using HistoryEngine.Events;
using HistoryEngine.Peoples;
using HistoryEngine.Serialization;
using HistoryEngine.World;
using Xunit;

namespace HistoryEngine.Tests;

/// <summary>Secrets rest on what happened, and the groups that act leave a world that can be read and continued.</summary>
public sealed class SecretsTests : IDisposable
{
    private static readonly WorldConfig Config = new()
    {
        Seed = 42, Years = 400, WorldSize = 4096, InitialCivilizations = 8, MapRasterResolution = 32, Features = WorldFeatures.Secrets,
    };

    private static readonly WorldConfig Acting = Config with { Features = WorldFeatures.Secrets | WorldFeatures.Plots };

    private static readonly Lazy<HistoryRun> Quiet = new(() => HistoryRun.Execute(Config));

    private static readonly Lazy<HistoryRun> Busy = new(() => HistoryRun.Execute(Acting));

    private static readonly Lazy<WorldExport> Read = new(() => Quiet.Value.ToExport());

    private static readonly Lazy<WorldExport> Acted = new(() => Busy.Value.ToExport());

    private readonly string _directory = Directory.CreateTempSubdirectory("historia-secrets-").FullName;

    public void Dispose() => Directory.Delete(_directory, recursive: true);

    [Fact]
    public void SecretsAloneChangeNothingButTheirOwnPartOfTheFile()
    {
        WorldExport plain = HistoryRun.Execute(Config with { Features = WorldFeatures.None }).ToExport();
        Assert.Equal(
            WorldExporter.Fingerprint(plain),
            WorldExporter.Fingerprint(Read.Value with { Meta = plain.Meta, Features = null }));
        Assert.DoesNotContain(Read.Value.Events, one => (int)one.Kind is >= 880 and <= 899);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public void EverySecretStandsOnTheHistory(bool acted)
    {
        WorldExport world = (acted ? Acted : Read).Value;
        ExportSecrets made = world.Features!.Secrets!;
        Assert.InRange(made.All.Count, 10, 90);
        Assert.InRange(made.Groups.Count, 2, 20);
        var figures = world.Figures.ToDictionary(one => one.Id);
        var towns = world.Settlements.ToDictionary(one => one.Id);
        HashSet<EntityId> all = figures.Keys.Concat(towns.Keys)
            .Concat(world.Civilizations.Select(one => one.Id)).Concat(world.Artifacts.Select(one => one.Id))
            .Concat(world.TradeRoutes.Select(one => one.Id)).Concat(world.HolySites.Select(one => one.Id))
            .Concat(world.Houses.Select(one => one.Id)).Concat(world.Religions.Select(one => one.Id)).ToHashSet();

        for (int at = 0; at < made.All.Count; at++)
        {
            ExportSecret one = made.All[at];
            Assert.All(one.EventIds, id => Assert.True(world.Events[id].Year <= one.Year + 1));
            Assert.Contains(one.PlaceId, towns.Keys);
            Assert.Contains(one.SubjectId, all);
            Assert.Contains(one.LiarId, figures.Keys);
            Assert.All(one.Knows, id => Assert.Contains(id, figures.Keys));

            Assert.InRange(one.Clues.Count, 3, 5);
            Assert.Equal(one.Clues.Count, one.Clues.Select(clue => clue.Kind).Distinct().Count());
            Assert.Equal(one.Group is null ? Secrets.Tell : "Sign", one.Clues[^1].Kind);
            // The nearest clue names nobody, or the page of who did it would say so.
            Assert.Null(one.Clues[^1].WhoId);
            foreach (ExportClue clue in one.Clues)
            {
                Assert.Contains(clue.AtId, all);
                if (clue.EventId is { } id) Assert.Equal(world.Events[id].Year, clue.Year);
            }

            if (one.Next is { } next) Assert.True(made.All[next].Year >= one.Year && next != at);
            if (one.Group is { } group) Assert.InRange(one.Year, made.Groups[group].Year, made.Groups[group].EndedYear ?? world.Meta.EndYear);
        }

        Assert.Equal(made.Groups.Count, made.Groups.Select(one => one.Key).Distinct().Count());
        foreach (ExportHiddenGroup group in made.Groups)
        {
            Assert.All(group.Members, one => Assert.InRange(one.Year, figures[one.FigureId].BirthYear, figures[one.FigureId].DeathYear ?? world.Meta.EndYear));
            Assert.All(group.EventIds, id => Assert.InRange(world.Events[id].Year, group.Year, (group.EndedYear ?? world.Meta.EndYear) + 1));
        }
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public void NothingIsToldBesideWhatItContradicts(bool acted)
    {
        WorldState world = (acted ? Busy : Quiet).Value.World;
        SecretsOfAWorld made = Secrets.Of(world);
        foreach (Secret one in made.All)
        {
            List<string> known = Secrets.TrueOf(world, one.Kind, one.Year, one.SubjectId, one.Events, one.Group < 0 ? null : made.Groups[one.Group].Year);
            string truth = $"truth.{one.Kind}.{one.Truth}", cover = $"cover.{one.Kind}.{one.Cover}";
            // What a plot is known to have been is told as it was.
            if (!one.Recorded || one.Group >= 0) Fits(truth, known.Append(cover));
            Fits(cover, known.Append(truth));
            foreach (SecretClue clue in one.Clues)
                Fits($"clue.{clue.Kind}.{clue.Line}", known.Concat(Secrets.TrueOfClue(world, clue)).Append(truth));
        }

        static void Fits(string line, IEnumerable<string> beside)
        {
            List<string> all = beside.ToList();
            Assert.True(Clash.Fits(Secrets.Clashes, line, all), $"{line} beside {string.Join(' ', all)}");
        }
    }

    /// <summary>Whatever is true of a secret, there is a truth for it where there was one before, a cover, and a line for each clue.</summary>
    [Fact]
    public void ThereIsAlwaysSomethingToTell()
    {
        var lives = new[] { new string[0], new[] { "FromCoast", "WentBack" }, new[] { "NoTrade", "NoReturn" }, new[] { "Accident" } };
        foreach (SecretKind kind in Enum.GetValues<SecretKind>())
        {
            string[][] facts = kind switch
            {
                SecretKind.Theft => new[] { new[] { "OnRoad" }, new[] { "Indoors" } },
                SecretKind.Well => new[] { new[] { "Wells" }, new[] { "River" } },
                SecretKind.Heresy => new[] { new[] { "Named" }, new[] { "Named", "Untried", "TooYoung" }, new[] { "TooYoung" } },
                _ => new[] { new string[0] },
            };
            foreach (string[] fact in facts)
            foreach (bool group in new[] { false, true })
            {
                List<string> known = fact.Append(kind.ToString()).Append("Alive").ToList();
                if (group) known.Add("NewGroup");
                string[] truths = Secrets.Truths.Where(one => one.Kind == kind && one.Needs.HasFlag(Secrets.Needs.Group) == group).Select(one => $"truth.{kind}.{one.Truth}").ToArray();
                if (truths.Length == 0) continue;
                string[] left = truths.Where(line => Clash.Fits(Secrets.Clashes, line, known)).ToArray();
                Assert.True(left.Length > 0, string.Join(' ', known));
                foreach (string truth in left)
                {
                    List<string> beside = known.Append(truth).ToList();
                    Assert.True(Enumerable.Range(0, Secrets.Covers).Count(i => Clash.Fits(Secrets.Clashes, $"cover.{kind}.{i}", beside)) >= 2, truth);
                    foreach ((string clue, int lines) in Secrets.ClueLines)
                    foreach (string[] life in lives)
                        Assert.True(Enumerable.Range(0, lines).Any(i => Clash.Fits(Secrets.Clashes, $"clue.{clue}.{i}", beside.Concat(life).ToList())), $"{clue} {truth} {string.Join(' ', life)}");
                }
            }
        }
    }

    /// <summary>A name spelt wrong would forbid nothing, and nobody would know.</summary>
    [Fact]
    public void EveryClashNamesSomethingThatExists()
    {
        HashSet<string> lines = Secrets.Truths.Select(one => $"truth.{one.Kind}.{one.Truth}")
            .Concat(Enum.GetValues<SecretKind>().SelectMany(kind => Enumerable.Range(0, Secrets.Covers).Select(i => $"cover.{kind}.{i}")))
            .Concat(Secrets.ClueLines.SelectMany(clue => Enumerable.Range(0, clue.Lines).Select(i => $"clue.{clue.Kind}.{i}"))).ToHashSet();
        HashSet<string> facts = Enum.GetNames<SecretKind>().Concat(new[]
        {
            "OnRoad", "Indoors", "NewGroup", "Named", "TooYoung", "Untried", "Wells", "River", "Alive", "FromCoast", "WentBack", "NoTrade", "NoReturn", "Accident",
        }).ToHashSet();
        foreach (Clash one in Secrets.Clashes)
        {
            Assert.Contains(one.Line, lines);
            Assert.All(one.With, with => Assert.True(lines.Contains(with) || facts.Contains(with), $"{one.Line}: {with}"));
        }
    }

    [Fact]
    public void AGroupThatActsLeavesItsDeedsInTheChronicle()
    {
        WorldExport world = Acted.Value;
        ExportHiddenGroup[] acting = world.Features!.Secrets!.Groups.Where(one => one.Acted).ToArray();
        Assert.NotEmpty(acting);
        Assert.DoesNotContain(Read.Value.Features!.Secrets!.Groups, one => one.Acted);

        ExportEvent[] deeds = world.Events.Where(one => (int)one.Kind is >= 880 and <= 899).ToArray();
        Assert.NotEmpty(deeds);
        // Rare: a world of this size has some, and is not ruled by them.
        Assert.True(deeds.Length < world.Events.Count / 100, $"{deeds.Length} of {world.Events.Count}");
        foreach (ExportEvent killing in deeds.Where(one => one.Kind == EventKind.NightKilling))
        {
            var dead = world.Figures.Single(one => one.Id == killing.Subject);
            Assert.Equal(killing.Year, dead.DeathYear);
        }

        foreach (ExportEvent stolen in deeds.Where(one => one.Kind == EventKind.ThingStolen))
            Assert.Contains(world.Artifacts, one => one.Id == stolen.Subject && one.LostYear == stolen.Year);
    }

    [Fact]
    public void ActingGroupsRepeatThemselvesAndAreContinued()
    {
        string expected = WorldExporter.ToJson(Acted.Value);
        string path = Path.Combine(_directory, "world.json.gz");
        HistoryRun first = HistoryRun.Execute(Acting with { Years = 210 });
        WorldFile.Write(path, first.ToStreamedExport());
        first.SaveState(path);
        Assert.True(expected == WorldExporter.ToJson(HistoryRun.Continue(path, Acting.Years).ToExport()), "The histories part.");
    }

    [Theory]
    [InlineData("en")]
    [InlineData("fr")]
    public void EveryNameHasItsWords(string language)
    {
        using JsonDocument file = JsonDocument.Parse(File.ReadAllText(
            Path.Combine(Root(), "viewer", "src", "app", "i18n", "lang", language + ".json")));
        JsonElement words = file.RootElement.GetProperty("secrets");
        foreach ((SecretKind kind, string truth, Secrets.Needs needs) in Secrets.Truths)
        {
            Has("truth", kind.ToString(), truth);
            if (!needs.HasFlag(Secrets.Needs.Group)) Has("tell", kind.ToString(), truth);
        }

        foreach (SecretKind kind in Enum.GetValues<SecretKind>())
        {
            Has("title", kind.ToString());
            Has("kind", kind.ToString());
            for (int i = 0; i < Secrets.Covers; i++) Has("cover", kind.ToString(), i.ToString());
        }

        foreach ((string kind, int lines) in Secrets.ClueLines)
        {
            for (int i = 0; i < lines; i++) Has("clue", kind, i.ToString());
            Has("lead", kind, "0");
            Has("lead", kind, "1");
        }

        foreach (HiddenGroupKind kind in Enum.GetValues<HiddenGroupKind>())
        {
            Has("groupKind", kind.ToString());
            for (int i = 0; i < Secrets.Aims; i++) Has("aim", kind.ToString(), i.ToString());
        }

        foreach (HiddenGroupEnd end in Enum.GetValues<HiddenGroupEnd>()) Has("end", end.ToString());
        foreach (string role in Secrets.Roles) Has("role", role);
        foreach (HiddenName name in HiddenGroups.Names)
        {
            Has("sign", name.Key);
            if (language == "fr") Assert.True(file.RootElement.GetProperty("narrationData").GetProperty("group").TryGetProperty(name.Name, out _), name.Name);
        }

        void Has(params string[] path)
        {
            JsonElement at = words;
            foreach (string step in path)
                Assert.True(at.TryGetProperty(step, out at), $"{language}: {string.Join('.', path)} is missing");
            Assert.False(string.IsNullOrWhiteSpace(at.GetString()));
        }
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public void WhatAnAuthorWroteIsLeftAloneUnlessTheyAskForIt(bool free)
    {
        File.WriteAllText(Path.Combine(_directory, PeoplePack.FileName), """
            {"format":1,"others":5,"peoples":[
              {"id":"a","name":"Aans","capital":"Aanholt","homeland":{"x":900,"z":1000}},
              {"id":"b","name":"Bens","homeland":{"x":1300,"z":1000}}]}
            """);
        string history = Path.Combine(_directory, AuthoredHistory.FolderName);
        Directory.CreateDirectory(history);
        File.WriteAllText(Path.Combine(history, "a.json"),
            """{"people":"a","facts":[{"id":"x","kind":"Text","at":0,"text":"The end."}]}""");
        PeoplePack pack = PeoplePack.Load(_directory);
        WorldFeatures features = WorldFeatures.Secrets | WorldFeatures.Plots;
        WorldState world = HistoryRun.Execute(
            new WorldConfig
            {
                Seed = 42, Years = 350, WorldSize = 4096, MapRasterResolution = 32,
                Features = free ? features | WorldFeatures.FreePeoples : features,
            }.WithPeoples(pack),
            peoples: pack).World;

        EntityId aans = world.Peoples!.RealmOf("a");
        Assert.True(world.Peoples.IsWritten(aans));
        SecretsOfAWorld made = Secrets.Of(world);
        Assert.NotEmpty(made.All);
        bool named = made.All.Any(one =>
                Theirs(one.PlaceId) || Theirs(one.SubjectId) || Theirs(one.WhoId) || Theirs(one.OtherId) || Theirs(one.LiarId)
                || one.Knows.Any(Theirs) || one.Clues.Any(clue => Theirs(clue.AtId) || Theirs(clue.WhoId) || Theirs(clue.AboutId)))
            || made.Groups.Any(one => Theirs(one.TownId) || one.Members.Any(member => Theirs(member.FigureId)));
        Assert.Equal(free, named);

        // The groups that act keep out of there too, and strike nobody of theirs.
        if (!free)
        {
            Assert.All(world.Chronicle.Events.Where(one => (int)one.Kind is >= 880 and <= 899),
                one => Assert.False(Theirs(one.Subject) || Theirs(one.Object) || Theirs(one.Location)));
        }

        bool Theirs(EntityId id) => id == aans || id.Kind switch
        {
            EntityKind.Settlement => world.Settlements[id].CivilizationId == aans || world.Settlements[id].FoundedBy == aans,
            EntityKind.Figure => world.Figures[id].CivilizationId == aans,
            _ => false,
        };
    }

    private static string Root()
    {
        string? at = AppContext.BaseDirectory;
        while (at is not null && !Directory.Exists(Path.Combine(at, "viewer", "src"))) at = Path.GetDirectoryName(at);
        return at ?? throw new DirectoryNotFoundException("The repository was not found above the tests.");
    }
}
