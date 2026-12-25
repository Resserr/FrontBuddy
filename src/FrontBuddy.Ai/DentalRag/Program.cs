using System.Text.Json;
using Azure.AI.OpenAI;
using Azure.Core.Serialization;
using Azure.Identity;
using Azure.Search.Documents;
using Azure.Search.Documents.Indexes;
using Azure.Search.Documents.Models;
using DentalRag;
using Microsoft.Extensions.AI;

var credential = new DefaultAzureCredential();
var searchEndpoint = new Uri("https://front-buddy-ai-search.search.windows.net");
var openAiEndpoint = new Uri("https://front-buddy-mf.openai.azure.com");

var searchOptions = new SearchClientOptions
{
    Serializer = new JsonObjectSerializer(new JsonSerializerOptions
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
    }),
};

var indexClient = new SearchIndexClient(searchEndpoint, credential, searchOptions);

var openAi = new AzureOpenAIClient(openAiEndpoint, credential);
var embedder = openAi.GetEmbeddingClient("text-embedding-3-small").AsIEmbeddingGenerator();
var chatClient = openAi.GetChatClient("gpt-5.4-mini").AsIChatClient();   // назва deployment-а
var searchClient = indexClient.GetSearchClient(IndexSetup.IndexName);

switch (args)
{
    case ["ingest"]:
        await new IndexSetup(indexClient).CreateAsync();
        var ingestor = new Ingestor();
        await ingestor.UploadAsync(ingestor.ReadChunks("data/clinic-1"), embedder, searchClient);
        break;

    case ["ask", var question]:
        await new Asker(searchClient, embedder, chatClient)
            .AskAsync(question, "clinic-1", CancellationToken.None);
        break;

    default:
        Console.WriteLine("Використання: ingest | ask \"питання\"");
        break;
}
