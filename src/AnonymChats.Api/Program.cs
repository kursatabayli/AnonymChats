using AnonymChats.Api.Hubs;
using AnonymChats.Api.Services;

namespace AnonymChats.Api;

internal abstract class Program
{
    public static void Main(string[] args)
    {
        var builder = WebApplication.CreateBuilder(args);

        builder.Services.AddSignalR(options =>
            {
                options.MaximumReceiveMessageSize = 256 * 1024; // 256 KB
                options.EnableDetailedErrors = builder.Environment.IsDevelopment();
            })
            .AddMessagePackProtocol();

        const string corsPolicyName = "ClientCors";
        var allowedOrigins = GetAllowedOrigins(builder.Configuration);

        builder.Services.AddCors(options =>
        {
            options.AddPolicy(corsPolicyName, policy =>
            {
                if (allowedOrigins.Length > 0)
                {
                    policy.WithOrigins(allowedOrigins)
                        .AllowAnyHeader()
                        .AllowAnyMethod()
                        .AllowCredentials();
                }
            });
        });

        builder.Services.AddSingleton<IMatchmakingService, MatchmakingService>();
        builder.Services.AddSingleton<ConnectionRateLimiter>();

        var app = builder.Build();

        // Configure the HTTP request pipeline.
        if (app.Environment.IsDevelopment())
        {
            app.MapOpenApi();
        }

        app.UseCors(corsPolicyName);
        app.MapHub<ChatHub>("/chat");

        app.Run();
    }

    private static string[] GetAllowedOrigins(ConfigurationManager configuration)
    {
        var origins = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        var configuredOrigins = configuration.GetSection("Cors:AllowedOrigins").Get<string[]>();
        if (configuredOrigins is not null)
        {
            foreach (var origin in configuredOrigins)
            {
                var trimmed = origin.Trim().TrimEnd('/');
                if (!string.IsNullOrEmpty(trimmed))
                {
                    origins.Add(trimmed);
                }
            }
        }

        var csvOrigins = configuration["CORS_ALLOWED_ORIGINS"];
        if (!string.IsNullOrWhiteSpace(csvOrigins))
        {
            foreach (var origin in csvOrigins.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            {
                var trimmed = origin.TrimEnd('/');
                if (!string.IsNullOrEmpty(trimmed))
                {
                    origins.Add(trimmed);
                }
            }
        }

        return [.. origins];
    }
}