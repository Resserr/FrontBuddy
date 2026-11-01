using Microsoft.Extensions.Logging;

namespace FrontBuddy.Application.Tests.TestSupport;

internal sealed record LogEntry(
    string Category,
    LogLevel Level,
    string Message,
    IReadOnlyList<KeyValuePair<string, object?>> State);

internal sealed class ListLoggerProvider : ILoggerProvider
{
    public List<LogEntry> Entries { get; } = [];

    /// <summary>Entries written by FrontBuddy code (excludes third-party noise such as MediatR's license notice).</summary>
    public IReadOnlyList<LogEntry> AppEntries => Entries.Where(entry => entry.Category.StartsWith("FrontBuddy.", StringComparison.Ordinal)).ToList();

    public ILogger CreateLogger(string categoryName) => new ListLogger(categoryName, Entries);

    public void Dispose()
    {
    }

    private sealed class ListLogger(string category, List<LogEntry> entries) : ILogger
    {
        public IDisposable? BeginScope<TState>(TState state)
            where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
        {
            var values = state as IReadOnlyList<KeyValuePair<string, object?>> ?? [];
            lock (entries)
            {
                entries.Add(new LogEntry(category, logLevel, formatter(state, exception), values));
            }
        }
    }
}
