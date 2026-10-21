using Microsoft.Extensions.DependencyInjection;

namespace FrontBuddy.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplicationLayer(this IServiceCollection services)
    {
        services.AddMediatR(cfg =>
        {
           cfg.RegisterServicesFromAssembly(typeof(DependencyInjection).Assembly); 
        });

        return services;
    }
    
}
