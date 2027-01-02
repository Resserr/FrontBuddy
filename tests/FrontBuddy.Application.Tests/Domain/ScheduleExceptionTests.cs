using FrontBuddy.Domain.Abstractions;
using FrontBuddy.Domain.OpeningHours;

namespace FrontBuddy.Application.Tests.Domain;

public sealed class ScheduleExceptionTests
{
    private static readonly DateTime Now = new(2026, 12, 26, 10, 0, 0, DateTimeKind.Utc);
    private static readonly DateOnly Today = new(2026, 12, 26);
    private static readonly ExceptionName Christmas = ExceptionName.Create("Різдво").Value;

    [Fact]
    public void Name_is_trimmed_and_limited_to_100_characters()
    {
        Assert.Equal("Різдво", ExceptionName.Create(" Різдво ").Value.Value);
        Assert.True(ExceptionName.Create(new string('a', 100)).IsSuccess);
        Assert.Equal(TextRules.TooLongError, ExceptionName.Create(new string('a', 101)).Error);
        Assert.Equal(TextRules.RequiredError, ExceptionName.Create(" ").Error);
    }

    [Fact]
    public void Today_or_later_can_be_created()
    {
        var exception = ScheduleException.Create(Guid.NewGuid(), Today, Christmas, DailyHours.Closed, Today, Now);

        Assert.True(exception.IsSuccess);
        Assert.True(exception.Value.Hours.IsClosed);
    }

    [Fact]
    public void A_past_date_cannot_be_created()
    {
        var result = ScheduleException.Create(Guid.NewGuid(), Today.AddDays(-1), Christmas, DailyHours.Closed, Today, Now);

        Assert.Equal(ScheduleExceptionErrors.DateInPast, result.Error);
    }

    [Fact]
    public void A_past_exception_can_be_edited_in_place_but_not_moved_to_another_past_date()
    {
        var exception = ScheduleException.Create(Guid.NewGuid(), Today, Christmas, DailyHours.Closed, Today, Now).Value;
        var later = Today.AddDays(10);
        var shortDay = DailyHours.Create(false, [("09:00", "14:00")]).Value;

        Assert.True(exception.Update(Today, ExceptionName.Create("Скорочений день").Value, shortDay, later, Now).IsSuccess);
        Assert.Equal("Скорочений день", exception.Name.Value);
        Assert.Equal(Now, exception.UpdatedOnUtc);
        Assert.Equal(ScheduleExceptionErrors.DateInPast, exception.Update(Today.AddDays(1), Christmas, shortDay, later, Now).Error);
    }
}
