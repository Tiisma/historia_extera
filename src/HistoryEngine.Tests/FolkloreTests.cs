using System.Text.Json;
using HistoryEngine.Core;
using HistoryEngine.Entities;
using HistoryEngine.Peoples;
using HistoryEngine.Serialization;
using HistoryEngine.World;
using Xunit;

namespace HistoryEngine.Tests;

/// <summary>The legends of a world: a fact under each, words for all of them, and nothing an author wrote.</summary>
public sealed class FolkloreTests
{
    private static HistoryRun Run(WorldFeatures features) => HistoryRun.Execute(new WorldConfig
    {
        Seed = 42, Years = 400, WorldSize = 4096, InitialCivilizations = 8, MapRasterResolution = 32, Features = features,
    });

    private static readonly Lazy<HistoryRun> Lived = new(() => Run(WorldFeatures.Legends));
    private static readonly Lazy<WorldExport> Told = new(() => Lived.Value.ToExport());

    private static IReadOnlyList<ExportLegend> Legends => Told.Value.Features!.Legends!.All;

    [Fact]
    public void TheyChangeNothingButTheirOwnPartOfTheFile()
    {
        WorldExport plain = Run(WorldFeatures.None).ToExport();
        Assert.Equal(
            WorldExporter.Fingerprint(plain),
            WorldExporter.Fingerprint(Told.Value with { Meta = plain.Meta, Features = null }));
    }

    [Fact]
    public void EachKindIsToldAndRestsOnAnEarlierFact()
    {
        WorldExport world = Told.Value;
        Assert.Equal(Enum.GetValues<FolktaleKind>(), Legends.Select(one => one.Kind).Distinct().OrderBy(kind => kind));
        foreach (ExportLegend one in Legends)
        {
            Assert.InRange(one.Tellings.Count, 1, 4);
            Assert.Equal(one.Tellings.Count, one.Tellings.Select(told => told.TellerId).Distinct().Count());
            Assert.All(one.EventIds, id => Assert.True(world.Events[id].Year <= one.AboutYear));
            if (one.Kind != FolktaleKind.LostThing) Assert.NotEmpty(one.EventIds);

            ExportTelling? before = null;
            foreach (ExportTelling told in one.Tellings)
            {
                var teller = world.Settlements.Single(town => town.Id == told.TellerId);
                Assert.InRange(told.Year, teller.FoundedYear, teller.AbandonedYear ?? world.Meta.EndYear);
                if (told.BookId is null) Assert.True(told.Year >= one.AboutYear + 50);
                if (before is not null)
                {
                    Assert.True(told.Year > before.Year);
                    Assert.True((told.Said ?? 0) >= (before.Said ?? 0));
                    Assert.NotEqual((before.Reason, before.Marvel, before.Custom), (told.Reason, told.Marvel, told.Custom));
                }

                before = told;
            }
        }
    }

    [Fact]
    public void NobodyTellsOfATownUnderTheirsBeforeItWasBuilt()
    {
        foreach (ExportLegend one in Legends.Where(one => one.Kind == FolktaleKind.Ruin))
        {
            bool under = one.WhoId is not null;
            Assert.All(one.Tellings, told => Assert.Equal(under, told.Marvel.StartsWith("Under", StringComparison.Ordinal)));
            Assert.All(one.Tellings, told => Assert.Equal(under, told.Custom.StartsWith("Under", StringComparison.Ordinal)));
            if (under) Assert.True(one.Tellings[0].Year > Told.Value.Settlements.Single(town => town.Id == one.WhoId).FoundedYear);
        }
    }

    [Fact]
    public void NothingIsToldBesideWhatItContradicts()
    {
        WorldState world = Lived.Value.World;
        foreach (Folktale tale in Folklore.Of(world))
        {
            List<string> known = Folklore.TrueOf(world, tale.Kind, tale.Fact, tale.SubjectId, tale.PlaceId, tale.Beast);
            foreach (FolktaleTelling told in tale.Tellings)
            {
                string[] lines = { "reason:" + told.Reason, "marvel:" + told.Marvel, "custom:" + told.Custom };
                foreach (string line in lines)
                {
                    Assert.True(
                        Folklore.Fits(tale.Kind, line, known.Concat(lines.Where(other => other != line)).ToList()),
                        $"{tale.Kind} {string.Join(' ', known)}: {string.Join(' ', lines)}");
                }
            }
        }
    }

    [Theory]
    [InlineData(FolktaleKind.Person, "marvel:Iron", "Murder")]
    [InlineData(FolktaleKind.Person, "reason:Alone", Folklore.Ruled)]
    [InlineData(FolktaleKind.Person, "marvel:Walked", "Road")]
    [InlineData(FolktaleKind.LostThing, "marvel:Warm", "BookDestroyed")]
    [InlineData(FolktaleKind.Origin, "marvel:Fire", "reason:Sea")]
    [InlineData(FolktaleKind.Origin, "reason:Sea", "marvel:Fire")]
    public void SomeLinesNeverMeet(FolktaleKind kind, string line, string beside) =>
        Assert.False(Folklore.Fits(kind, line, new[] { beside }));

    /// <summary>Whatever is true and whatever was heard, a teller has another line to choose, and at least three to begin with.</summary>
    [Fact]
    public void EveryFactKeepsEnoughToTell()
    {
        using JsonDocument file = JsonDocument.Parse(File.ReadAllText(Path.Combine(Root(), "viewer", "src", "app", "i18n", "lang", "en.json")));
        JsonElement words = file.RootElement.GetProperty("folklore");
        string[] beasts = words.GetProperty("beast").EnumerateObject().Select(one => one.Name).ToArray();
        var names = new HashSet<string>(beasts) { Folklore.Ruled, Folklore.Dry };
        foreach (FolktaleKind kind in Enum.GetValues<FolktaleKind>())
        {
            string[] facts = words.GetProperty("core").GetProperty(kind.ToString()).EnumerateObject().Select(one => one.Name).ToArray();
            names.UnionWith(facts);
            string?[] with = kind switch
            {
                FolktaleKind.Beast => beasts,
                FolktaleKind.Person => new string?[] { null, Folklore.Ruled },
                _ => new string?[] { null },
            };
            foreach (string fact in facts)
            foreach (string? more in with)
            foreach (bool dry in new[] { false, true })
            foreach (bool under in kind == FolktaleKind.Ruin ? new[] { false, true } : new[] { false })
            {
                var known = new List<string> { fact };
                if (more is not null) known.Add(more);
                if (dry) known.Add(Folklore.Dry);
                List<string> Left(string slot, IEnumerable<string> all, params string[] beside) =>
                    all.Select(name => slot + ":" + name).Where(line => Folklore.Fits(kind, line, known.Concat(beside).ToList())).ToList();

                string[] everyReason = Folklore.Reasons[(int)kind];
                IEnumerable<string> everyMarvel = under ? Folklore.UnderMarvels : Folklore.Marvels[(int)kind];
                if (fact == "BookDestroyed") everyMarvel = everyMarvel.Concat(Folklore.BurnedMarvels);
                string[] everyCustom = under ? Folklore.UnderCustoms : Folklore.Customs[(int)kind];

                string of = $"{kind} {string.Join(' ', known)}";
                List<string> reasons = Left("reason", everyReason), marvels = Left("marvel", everyMarvel), customs = Left("custom", everyCustom);
                Assert.True(reasons.Count >= 3, $"{of}: {reasons.Count} reasons");
                Assert.True(marvels.Count >= 3, $"{of}: {marvels.Count} marvels");
                Assert.True(customs.Count >= 3, $"{of}: {customs.Count} customs");
                foreach (string marvel in marvels)
                foreach (string custom in customs)
                    Assert.True(Left("reason", everyReason, marvel, custom).Count >= 2, $"{of} {marvel} {custom}");
                foreach (string reason in reasons)
                {
                    foreach (string custom in customs)
                        Assert.True(Left("marvel", everyMarvel, reason, custom).Count >= 2, $"{of} {reason} {custom}");
                    foreach (string marvel in marvels)
                        Assert.True(Left("custom", everyCustom, reason, marvel).Count >= 2, $"{of} {reason} {marvel}");
                }
            }
        }

        // A name spelt wrong would forbid nothing, and nobody would know.
        foreach (Folklore.Clash one in Folklore.Clashes)
        {
            Assert.True(Known(one.Kind, one.Line), one.Line);
            Assert.All(one.With, with => Assert.True(names.Contains(with) || Known(one.Kind, with), $"{one.Line}: {with}"));
        }

        static bool Known(FolktaleKind kind, string line)
        {
            string[] parts = line.Split(':');
            return parts.Length == 2 && parts[0] switch
            {
                "reason" => Folklore.Reasons[(int)kind].Concat(Folklore.OwnReasons).Contains(parts[1]),
                "marvel" => Folklore.Marvels[(int)kind].Contains(parts[1]),
                "custom" => Folklore.Customs[(int)kind].Contains(parts[1]),
                _ => false,
            };
        }
    }

    [Theory]
    [InlineData("en")]
    [InlineData("fr")]
    public void EveryNameHasItsWords(string language)
    {
        using JsonDocument file = JsonDocument.Parse(File.ReadAllText(
            Path.Combine(Root(), "viewer", "src", "app", "i18n", "lang", language + ".json")));
        JsonElement words = file.RootElement.GetProperty("folklore");
        foreach (FolktaleKind kind in Enum.GetValues<FolktaleKind>())
        {
            bool town = kind is FolktaleKind.Ruin or FolktaleKind.Disaster;
            foreach (string name in Folklore.Reasons[(int)kind].Concat(town ? Folklore.OwnReasons : Array.Empty<string>()))
                Has("reason", town ? "Town" : kind.ToString(), name);
            foreach (string name in Folklore.Marvels[(int)kind].Concat(kind == FolktaleKind.Ruin ? Folklore.UnderMarvels : Array.Empty<string>())
                .Concat(kind == FolktaleKind.LostThing ? Folklore.BurnedMarvels : Array.Empty<string>()))
            {
                Has("marvel", kind.ToString(), name);
                Has("title", kind.ToString(), name);
            }

            foreach (string name in Folklore.Customs[(int)kind].Concat(kind == FolktaleKind.Ruin ? Folklore.UnderCustoms : Array.Empty<string>()))
                Has("custom", kind.ToString(), name);
        }

        foreach (ExportLegend one in Legends)
        {
            Has("core", one.Kind.ToString(), one.Fact);
            if (one.Beast is not null) Has("beast", one.Beast);
        }

        void Has(params string[] path)
        {
            JsonElement at = words;
            foreach (string step in path)
                Assert.True(at.TryGetProperty(step, out at), $"{language}: {string.Join('.', path)} is missing");
            // A line told often has several ways to say it, numbered.
            if (at.ValueKind == JsonValueKind.Object) at = at.GetProperty("0");
            Assert.False(string.IsNullOrWhiteSpace(at.GetString()));
        }
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public void WhatAnAuthorWroteIsLeftAloneUnlessTheyAskForIt(bool free)
    {
        string folder = Directory.CreateTempSubdirectory("historia-folklore-").FullName;
        try
        {
            File.WriteAllText(Path.Combine(folder, PeoplePack.FileName), """
                {"format":1,"peoples":[
                  {"id":"a","name":"Aans","capital":"Aanholt","homeland":{"x":900,"z":1000}},
                  {"id":"b","name":"Bens","homeland":{"x":1300,"z":1000}}]}
                """);
            string history = Path.Combine(folder, AuthoredHistory.FolderName);
            Directory.CreateDirectory(history);
            File.WriteAllText(Path.Combine(history, "a.json"),
                """{"people":"a","facts":[{"id":"x","kind":"Text","at":0,"text":"The end."}]}""");
            PeoplePack pack = PeoplePack.Load(folder);
            WorldState world = HistoryRun.Execute(
                new WorldConfig
                {
                    Seed = 42, Years = 250, WorldSize = 2048, MapRasterResolution = 32,
                    Features = free ? WorldFeatures.Legends | WorldFeatures.FreeLegends : WorldFeatures.Legends,
                }.WithPeoples(pack),
                peoples: pack).World;

            EntityId aans = world.Peoples!.RealmOf("a");
            Assert.True(world.Peoples.IsWritten(aans));
            bool named = Folklore.Of(world).Any(tale =>
                tale.SubjectId == aans || Of(tale.PlaceId) || (tale.SubjectId.Kind == EntityKind.Figure && world.Figures[tale.SubjectId].CivilizationId == aans)
                || tale.Tellings.Any(told => told.FoeId == aans || Of(told.TellerId)));
            Assert.Equal(free, named);

            bool Of(EntityId town) => world.Settlements[town].CivilizationId == aans || world.Settlements[town].FoundedBy == aans;
        }
        finally
        {
            Directory.Delete(folder, recursive: true);
        }
    }

    private static string Root()
    {
        string? at = AppContext.BaseDirectory;
        while (at is not null && !Directory.Exists(Path.Combine(at, "viewer", "src"))) at = Path.GetDirectoryName(at);
        return at ?? throw new DirectoryNotFoundException("The repository was not found above the tests.");
    }
}
