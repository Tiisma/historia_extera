using System.Text.Json;
using HistoryEngine.Core;
using HistoryEngine.Entities;
using HistoryEngine.Events;
using HistoryEngine.Peoples;
using HistoryEngine.Serialization;
using HistoryEngine.World;
using Xunit;

namespace HistoryEngine.Tests;

/// <summary>The papers of a world: something that happened under each, words for all of them, and nothing about an author's peoples.</summary>
public sealed class PapersTests
{
    private static HistoryRun Run(WorldFeatures features) => HistoryRun.Execute(new WorldConfig
    {
        Seed = 42, Years = 400, WorldSize = 4096, InitialCivilizations = 8, MapRasterResolution = 32, Features = features,
    });

    private static readonly Lazy<HistoryRun> Written = new(() => Run(WorldFeatures.Papers));

    private static readonly Lazy<WorldExport> File = new(() => Written.Value.ToExport());

    private static IReadOnlyList<ExportPaper> All => File.Value.Features!.Papers!.All;

    [Fact]
    public void TheyChangeNothingButTheirOwnPartOfTheFile()
    {
        WorldExport plain = Run(WorldFeatures.None).ToExport();
        Assert.Null(plain.Features?.Papers);
        Assert.Equal(
            WorldExporter.Fingerprint(plain),
            WorldExporter.Fingerprint(File.Value with { Meta = plain.Meta, Features = null }));
    }

    [Fact]
    public void TheSameHistoryLeavesTheSamePapers()
    {
        string first = JsonSerializer.Serialize(All);
        Assert.Equal(first, JsonSerializer.Serialize(ExportPapers.Of(Written.Value.World)!.All));
        Assert.InRange(All.Count, 40, 60);
        Assert.True(first.Length < 150_000);
    }

    [Fact]
    public void EachRestsOnWhatHappenedAndIsWrittenBySomebodyWhoLived()
    {
        WorldExport world = File.Value;
        var figures = world.Figures.ToDictionary(one => one.Id);
        var towns = world.Settlements.ToDictionary(one => one.Id);
        Assert.True(All.Select(one => one.Kind).Distinct().Count() >= 7);
        foreach (ExportPaper one in All)
        {
            Assert.NotEmpty(one.EventIds);
            // A will is written the year before the death that opens it, and a plot is known later than it is made.
            if (one.Case is not ("Will.Life" or "Letter.Plot"))
                Assert.All(one.EventIds.Take(1), id => Assert.True(world.Events[id].Year <= one.Year, one.Case));
            foreach (EntityId? id in new EntityId?[] { one.AuthorId, one.ToId })
            {
                if (id is not { Kind: EntityKind.Figure } who) continue;
                Assert.True(figures[who].BirthYear < one.Year && (figures[who].DeathYear ?? int.MaxValue) >= one.Year, $"{one.Case} {who} {one.Year}");
            }

            Assert.InRange(one.Year, towns[one.PlaceId].FoundedYear, towns[one.PlaceId].AbandonedYear ?? world.Meta.EndYear);
            Assert.Equal(one.Keeper == PaperKeeper.Ruin, towns[one.KeptAt].AbandonedYear is not null);
            Assert.Equal(one.Lines.Count, one.Lines.Distinct().Count());
        }
    }

    [Fact]
    public void TwoSidesOfOneMatterNameEachOther()
    {
        for (int i = 0; i < All.Count; i++)
        {
            if (All[i].AnswersTo is not int other) continue;
            Assert.Equal(i, All[other].AnswersTo);
            Assert.NotEqual(All[i].Case, All[other].Case);
        }

        Assert.Contains(All, one => one.AnswersTo is not null);
    }

    /// <summary>A number that the author changes is given as told and as it was, and the note beside it says so.</summary>
    [Fact]
    public void WhatIsBentIsSaidBesideIt()
    {
        foreach (ExportPaper one in All.Where(one => one.Bend is "FewerDead" or "MoreDead"))
            Assert.Equal(one.Bend == "FewerDead", one.Numbers!["told"] < one.Numbers["dead"]);
        Assert.True(All.Count(one => one.Bend == "None") < All.Count / 4);
    }

    /// <summary>What is known without the tags of a paper: its season, its place, how far it goes, and what it answers.</summary>
    [Fact]
    public void NothingIsWrittenBesideWhatItContradicts()
    {
        WorldState world = Written.Value.World;
        var facts = new PaperFacts(world);
        List<Paper> papers = Papers.Of(world);
        for (int i = 0; i < papers.Count; i++)
        {
            Paper one = papers[i];
            int day = one.Day - 1 + (one.Season switch { "Spring" => 1, "Summer" => 2, "Autumn" => 3, _ => 0 } * world.Config.Calendar.DaysPerSeason);
            List<string> known = Papers.Setting(world, facts, one.Case, Array.Empty<string>(), one.Year, day, one.PlaceId, one.ToId, one.Events[0]);
            known.RemoveAll(fact => fact is "Spring" or "Summer" or "Autumn" or "Winter" or PaperLines.NoSeason);
            known.Add(one.Season ?? PaperLines.NoSeason);
            if (one.AnswersTo >= 0 && one.AnswersTo < i) known.AddRange(papers[one.AnswersTo].Lines.Append(papers[one.AnswersTo].Case));
            foreach (string line in one.Lines)
            {
                Assert.True(
                    Clash.Fits(PaperLines.Clashes, line, known.Concat(one.Lines.Where(other => other != line)).ToList()),
                    $"{one.Case} {one.Year}: {line} beside {string.Join(' ', known)} {string.Join(' ', one.Lines)}");
            }
        }
    }

    /// <summary>Whatever is true and whatever was written before it, each part of a paper has something to say.</summary>
    [Fact]
    public void NoPartIsLeftWithoutALine()
    {
        string[][] sides =
        {
            new[] { "Winter", "Spring", "Summer", "Autumn", PaperLines.NoSeason }, new[] { PaperLines.Near, PaperLines.Far },
            new[] { PaperLines.Walled, PaperLines.NoWalls }, new[] { "", PaperLines.NoFrost }, new[] { "", PaperLines.Inland },
            new[] { "", "Wells", "SmallHeir", "Modest", "InSack", "OnRoad" },
        };
        var settings = new List<List<string>> { new() };
        foreach (string[] side in sides)
            settings = settings.SelectMany(so => side.Select(one => one.Length == 0 ? so : so.Append(one).ToList())).ToList();

        foreach ((string name, _) in PaperLines.Cases)
        {
            PaperLines.Slot[] slots = PaperLines.Of(name);
            for (int at = 0; at < slots.Length; at++)
            {
                PaperLines.Slot slot = slots[at];
                if (slot.Maybe) continue;
                // What stands before it, in the paper or in the petition it answers.
                string[] every = slots.Take(at).Concat(name == "Letter.Answer" ? PaperLines.Of("Petition.Sacked") : Array.Empty<PaperLines.Slot>())
                    .SelectMany(one => one.Lines).Select(line => line.Key)
                    .Where(key => PaperLines.Clashes.Any(clash => clash.Line == key || clash.With.Contains(key))).Append(string.Empty).ToArray();
                foreach (string[] needs in slot.Lines.Select(line => line.Needs.Where(need => need[0] != '!').ToArray()))
                {
                    PaperLines.Line[] fit = slot.Lines.Where(line => line.Needs.All(need => need[0] == '!' ? !needs.Contains(need.Substring(1)) : needs.Contains(need))).ToArray();
                    foreach (List<string> setting in settings)
                    {
                        List<string> known = setting.Concat(needs).Append(name).ToList();
                        foreach (string before in every)
                        {
                            if (before.Length > 0 && !Clash.Fits(PaperLines.Clashes, before, known)) continue;
                            List<string> beside = known.Append(before).ToList();
                            Assert.True(fit.Any(line => Clash.Fits(PaperLines.Clashes, line.Key, beside)), $"{slot.Lines[0].Key}: {string.Join(' ', beside)}");
                        }
                    }
                }
            }
        }
    }

    /// <summary>A name spelt wrong would forbid nothing, and nobody would know.</summary>
    [Fact]
    public void EveryClashNamesSomethingThatExists()
    {
        HashSet<string> lines = PaperLines.AllKeys().ToHashSet();
        HashSet<string> facts = PaperLines.Cases.SelectMany(one => PaperLines.Of(one.Case)).SelectMany(slot => slot.Lines).SelectMany(line => line.Needs)
            .Select(need => need.TrimStart('!')).Concat(PaperLines.Cases.Select(one => one.Case))
            .Concat(new[]
            {
                "Winter", "Spring", "Summer", "Autumn", PaperLines.NoSeason, PaperLines.NoFrost, PaperLines.Near, PaperLines.Far, PaperLines.Walled,
                PaperLines.NoWalls, PaperLines.Inland, "Wells", "SmallHeir", "Modest", "InSack", "OnRoad",
            }).ToHashSet();
        foreach (Clash one in PaperLines.Clashes)
        {
            Assert.Contains(one.Line, lines);
            Assert.All(one.With, with => Assert.True(lines.Contains(with) || facts.Contains(with), $"{one.Line}: {with}"));
        }
    }

    [Theory]
    [InlineData("en")]
    [InlineData("fr")]
    public void EveryNameHasItsWords(string language)
    {
        using JsonDocument file = JsonDocument.Parse(System.IO.File.ReadAllText(
            Path.Combine(Root(), "viewer", "src", "app", "i18n", "lang", language + ".json")));
        JsonElement words = file.RootElement.GetProperty("papers");
        foreach (string key in PaperLines.AllKeys()) Has("lines." + key);
        foreach (string good in Papers.Wares.SelectMany(one => one.Goods)) Has("good." + good);
        for (int i = 1; i <= Papers.CopyistNotes; i++) Has("note." + i);
        foreach (PaperKind kind in Enum.GetValues<PaperKind>()) Has("kind." + kind);
        foreach (PaperKeeper keeper in Enum.GetValues<PaperKeeper>()) Has("keeper." + keeper);
        foreach ((string name, _) in PaperLines.Cases) Has("title." + name);
        foreach (ExportPaper one in All)
        {
            Has("bend." + one.Bend);
            Has("dating." + one.Dating);
            if (one.Season is not null) Has("season." + one.Season);
        }

        void Has(string path)
        {
            JsonElement at = words;
            foreach (string step in path.Split('.'))
                Assert.True(at.TryGetProperty(step, out at), $"{language}: {path} is missing");
            Assert.False(string.IsNullOrWhiteSpace(at.GetString()), path);
        }
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public void WhatAnAuthorWroteIsLeftAloneUnlessTheyAskForIt(bool free)
    {
        string folder = Directory.CreateTempSubdirectory("historia-papers-").FullName;
        try
        {
            System.IO.File.WriteAllText(Path.Combine(folder, PeoplePack.FileName), """
                {"format":1,"peoples":[
                  {"id":"a","name":"Aans","capital":"Aanholt","homeland":{"x":900,"z":1000}},
                  {"id":"b","name":"Bens","homeland":{"x":1300,"z":1000}}]}
                """);
            string history = Path.Combine(folder, AuthoredHistory.FolderName);
            Directory.CreateDirectory(history);
            System.IO.File.WriteAllText(Path.Combine(history, "a.json"),
                """{"people":"a","facts":[{"id":"x","kind":"Text","at":0,"text":"The end."}]}""");
            PeoplePack pack = PeoplePack.Load(folder);
            WorldState world = HistoryRun.Execute(
                new WorldConfig
                {
                    Seed = 42, Years = 250, WorldSize = 2048, MapRasterResolution = 32,
                    Features = free ? WorldFeatures.Papers | WorldFeatures.FreePeoples : WorldFeatures.Papers,
                }.WithPeoples(pack),
                peoples: pack).World;

            EntityId aans = world.Peoples!.RealmOf("a");
            Assert.True(world.Peoples.IsWritten(aans));
            List<Paper> papers = Papers.Of(world);
            bool named = papers.Any(one =>
                one.Names.Values.Append(one.AuthorId).Append(one.ToId).Append(one.PlaceId).Append(one.RealmId).Append(one.KeptAt).Append(one.KeptBy).Any(Of));
            if (free) Assert.NotEmpty(papers);
            Assert.Equal(free, named);

            bool Of(EntityId id) => id == aans
                || (id.Kind == EntityKind.Settlement && (world.Settlements[id].CivilizationId == aans || world.Settlements[id].FoundedBy == aans))
                || (id.Kind == EntityKind.Figure && world.Figures[id].CivilizationId == aans);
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
