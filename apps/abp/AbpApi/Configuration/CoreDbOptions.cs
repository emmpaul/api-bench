using System.ComponentModel.DataAnnotations;
using Microsoft.Data.SqlClient;

namespace AbpApi.Configuration;

public class CoreDbOptions
{
    [Required, ConfigurationKeyName("CORE_DB_HOST")]
    public string Host { get; set; } = "";

    [Range(1, 65535), ConfigurationKeyName("CORE_DB_PORT")]
    public int Port { get; set; } = 1433;

    [Required, ConfigurationKeyName("CORE_DB_USER")]
    public string User { get; set; } = "";

    [Required, ConfigurationKeyName("CORE_DB_PASSWORD")]
    public string Password { get; set; } = "";

    [Required, ConfigurationKeyName("CORE_DB_DATABASE")]
    public string Database { get; set; } = "";

    [Range(1, 1000), ConfigurationKeyName("CORE_DB_POOL")]
    public int Pool { get; set; } = 20;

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
