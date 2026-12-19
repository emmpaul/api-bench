using System.ComponentModel.DataAnnotations;
using Microsoft.Data.SqlClient;

namespace AspNetCoreApi.Configuration;

public sealed class CoreDbOptions
{
    [Required, ConfigurationKeyName("CORE_DB_HOST")]
    public string Host { get; init; } = "";

    [Range(1, 65535), ConfigurationKeyName("CORE_DB_PORT")]
    public int Port { get; init; } = 1433;

    [Required, ConfigurationKeyName("CORE_DB_USER")]
    public string User { get; init; } = "";

    [Required, ConfigurationKeyName("CORE_DB_PASSWORD")]
    public string Password { get; init; } = "";

    [Required, ConfigurationKeyName("CORE_DB_DATABASE")]
    public string Database { get; init; } = "";

    [Range(1, 1000), ConfigurationKeyName("CORE_DB_POOL")]
    public int Pool { get; init; } = 20;

    // L'app n'a qu'un processus et qu'une chaîne de connexion : Max Pool Size est le plafond total.
    public string ToConnectionString() => new SqlConnectionStringBuilder
    {
        DataSource = $"{Host},{Port}",
        InitialCatalog = Database,
        UserID = User,
        Password = Password,
        MaxPoolSize = Pool,
        TrustServerCertificate = true,
    }.ConnectionString;
}
