using System.Text.RegularExpressions;
using Azure.Search.Documents;
using Microsoft.Extensions.AI;

namespace DentalRag;

public class Ingestor
{
    private readonly Regex sectionDataRegex = new Regex(@"^(?<section>.+?)\n(?<text>.+)", RegexOptions.Singleline | RegexOptions.Compiled);
    public List<ClinicChunk> ReadChunks(string folder)
    {
        var chunks = new List<ClinicChunk>();
        var clinicId = Path.GetFileName(folder);

        foreach (var path in Directory.GetFiles(folder, "*.md"))
        {
            var content = File.ReadAllText(path);
            var parts = content.Split("\n## ");
            
            var title = parts.FirstOrDefault()?.TrimStart('#', ' ').Trim() ?? string.Empty;

            var index = 1;

            foreach(var part in parts.Skip(1))
            {
                var match = sectionDataRegex.Match(part);
                if (match.Success)
                {
                    chunks.Add(new ClinicChunk
                    {
                        Id = $"{clinicId}_{Path.GetFileNameWithoutExtension(path)}_{index++}",
                        ClinicId = clinicId,
                        FileName = Path.GetFileName(path),
                        Section = match.Groups["section"].Value.Trim(),
                        Category = title,
                        Content = $"{title} → {match.Groups["section"].Value.Trim()}: {match.Groups["text"].Value.Trim()}"
                    });
                }

            }

        }

        return chunks;
    }

    public async Task UploadAsync(
        List<ClinicChunk> chunks,
        IEmbeddingGenerator<string, Embedding<float>> embedder,
        SearchClient searchClient)
    {
        // текст → вектори
        var embeddings = await embedder.GenerateAsync(chunks.Select(c => c.Content));

        for (var i = 0; i < chunks.Count; i++)
            chunks[i].ContentVector = embeddings[i].Vector.ToArray();

        // запис в індекс
        var response = await searchClient.MergeOrUploadDocumentsAsync(chunks);
        var uploaded = response.Value.Results.Count(r => r.Succeeded);

        Console.WriteLine($"Завантажено: {uploaded} з {chunks.Count}");
    }
}
