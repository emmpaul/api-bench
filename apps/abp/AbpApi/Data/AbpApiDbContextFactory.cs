using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace AbpApi.Data;

public class AbpApiDbContextFactory : IDesignTimeDbContextFactory<AbpApiDbContext>
{
    public AbpApiDbContext CreateDbContext(string[] args)
    {
        AbpApiGlobalFeatureConfigurator.Configure();
        AbpApiModuleExtensionConfigurator.Configure();

        AbpApiEfCoreEntityExtensionMappings.Configure();
        var configuration = BuildConfiguration();

        var builder = new DbContextOptionsBuilder<AbpApiDbContext>()
            .UseSqlServer(configuration.GetConnectionString("Default"));

        return new AbpApiDbContext(builder.Options);
    }

    private static IConfigurationRoot BuildConfiguration()
    {
        var builder = new ConfigurationBuilder()
            .SetBasePath(Directory.GetCurrentDirectory())
            .AddJsonFile("appsettings.json", optional: false)
            .AddEnvironmentVariables();

        return builder.Build();
    }
}