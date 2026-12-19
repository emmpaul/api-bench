using Microsoft.EntityFrameworkCore;

namespace AspNetCoreApi.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Product> Products => Set<Product>();
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<TaxRate> TaxRates => Set<TaxRate>();

    // Les vues sont en lecture seule : des entités sans clé ne sont jamais suivies.
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Product>(product =>
        {
            product.HasNoKey().ToView("product", "app");
            product.Property(p => p.CatalogId).HasColumnName("catalog_id");
            product.Property(p => p.Lang).HasColumnName("lang").HasMaxLength(2).IsFixedLength();
            product.Property(p => p.ProductId).HasColumnName("product_id");
            product.Property(p => p.Name).HasColumnName("name").HasMaxLength(200);
            product.Property(p => p.Description).HasColumnName("description").HasMaxLength(1000);
            product.Property(p => p.CategoryId).HasColumnName("category_id");
            product.Property(p => p.RegionId).HasColumnName("region_id");
            product.Property(p => p.Supplier).HasColumnName("supplier").HasMaxLength(100);
            product.Property(p => p.Price).HasColumnName("price").HasPrecision(12, 2);
        });

        modelBuilder.Entity<Category>(category =>
        {
            category.HasNoKey().ToView("category", "app");
            category.Property(c => c.Lang).HasColumnName("lang").HasMaxLength(2).IsFixedLength();
            category.Property(c => c.CategoryId).HasColumnName("category_id");
            category.Property(c => c.Name).HasColumnName("name").HasMaxLength(100);
        });

        modelBuilder.Entity<TaxRate>(tax =>
        {
            tax.HasNoKey().ToView("tax_rate", "app");
            tax.Property(t => t.Code).HasColumnName("tax_code").HasMaxLength(10);
            tax.Property(t => t.Rate).HasColumnName("rate").HasPrecision(9, 5);
            tax.Property(t => t.Position).HasColumnName("position");
        });
    }
}
