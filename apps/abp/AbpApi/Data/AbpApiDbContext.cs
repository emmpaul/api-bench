using AbpApi.Entities;
using Microsoft.EntityFrameworkCore;
using Volo.Abp.EntityFrameworkCore;

namespace AbpApi.Data;

public class AbpApiDbContext : AbpDbContext<AbpApiDbContext>
{
    public DbSet<Product> Products => Set<Product>();
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<TaxRate> TaxRates => Set<TaxRate>();

    public AbpApiDbContext(DbContextOptions<AbpApiDbContext> options)
        : base(options)
    {
    }

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        builder.Entity<Product>(product =>
        {
            product.ToView("product", "app");
            product.HasKey(p => new { p.CatalogId, p.Lang, p.ProductId });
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

        builder.Entity<Category>(category =>
        {
            category.ToView("category", "app");
            category.HasKey(c => new { c.Lang, c.CategoryId });
            category.Property(c => c.Lang).HasColumnName("lang").HasMaxLength(2).IsFixedLength();
            category.Property(c => c.CategoryId).HasColumnName("category_id");
            category.Property(c => c.Name).HasColumnName("name").HasMaxLength(100);
        });

        builder.Entity<TaxRate>(tax =>
        {
            tax.ToView("tax_rate", "app");
            tax.HasKey(t => t.Code);
            tax.Property(t => t.Code).HasColumnName("tax_code").HasMaxLength(10);
            tax.Property(t => t.Rate).HasColumnName("rate").HasPrecision(9, 5);
            tax.Property(t => t.Position).HasColumnName("position");
        });
    }
}
