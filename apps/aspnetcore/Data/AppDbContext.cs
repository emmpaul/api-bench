using Microsoft.EntityFrameworkCore;

namespace AspNetCoreApi.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options);
