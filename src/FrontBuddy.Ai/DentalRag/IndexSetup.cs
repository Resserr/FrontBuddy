using Azure.Search.Documents.Indexes;
using Azure.Search.Documents.Indexes.Models;

namespace DentalRag;

public class IndexSetup(SearchIndexClient client)
{
    public const string IndexName = "dental-chunks";

    public async Task CreateAsync()
    {
        var index = new SearchIndex(IndexName)
        {
            Fields =
            {
                new SimpleField("id", SearchFieldDataType.String) { IsKey = true },
                new SimpleField("clinicId", SearchFieldDataType.String) { IsFilterable = true },
                new SearchableField("content") { AnalyzerName = LexicalAnalyzerName.UkMicrosoft },
                new VectorSearchField("contentVector", 1536, "vector-profile"),
                new SimpleField("fileName", SearchFieldDataType.String),
                new SimpleField("section", SearchFieldDataType.String),
                new SimpleField("category", SearchFieldDataType.String) { IsFilterable = true },
            },
            VectorSearch = new VectorSearch
            {
                Algorithms = { new HnswAlgorithmConfiguration("hnsw") },
                Profiles = { new VectorSearchProfile("vector-profile", "hnsw") },
            },
        };

        await client.CreateOrUpdateIndexAsync(index);
    }
}
