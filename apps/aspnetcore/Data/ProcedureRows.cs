using System.ComponentModel.DataAnnotations.Schema;
using Microsoft.EntityFrameworkCore;

namespace AspNetCoreApi.Data;

// Rangées rendues par les procédures de la porte. Les colonnes sont NULL quand « outcome » est un refus.

public sealed class EnteredCode
{
    [Column("outcome")] public required string Outcome { get; init; }
    [Column("token")] public string? Token { get; init; }
    [Column("kind")] public string? Kind { get; init; }
    [Column("balance"), Precision(12, 2)] public decimal? Balance { get; init; }
    [Column("expires_at")] public DateTime? ExpiresAt { get; init; }
}

public sealed class SessionBalance
{
    [Column("outcome")] public required string Outcome { get; init; }
    [Column("catalog_id")] public int? CatalogId { get; init; }
    [Column("balance"), Precision(12, 2)] public decimal? Balance { get; init; }
}

public sealed class StartedOrder
{
    [Column("outcome")] public required string Outcome { get; init; }
    [Column("order_number")] public string? OrderNumber { get; init; }
    [Column("credit_amount"), Precision(12, 2)] public decimal? CreditAmount { get; init; }
}

public sealed class OpenOrder
{
    [Column("order_number")] public required string OrderNumber { get; init; }
    [Column("credit_amount"), Precision(12, 2)] public decimal CreditAmount { get; init; }
}

public sealed class ReceiptRow
{
    [Column("outcome")] public required string Outcome { get; init; }
    [Column("order_number")] public string? OrderNumber { get; init; }
    [Column("status")] public string? Status { get; init; }
    [Column("subtotal"), Precision(12, 2)] public decimal? Subtotal { get; init; }
    [Column("tax1_code")] public string? Tax1Code { get; init; }
    [Column("tax1_rate"), Precision(9, 5)] public decimal? Tax1Rate { get; init; }
    [Column("tax1_amount"), Precision(12, 2)] public decimal? Tax1Amount { get; init; }
    [Column("tax2_code")] public string? Tax2Code { get; init; }
    [Column("tax2_rate"), Precision(9, 5)] public decimal? Tax2Rate { get; init; }
    [Column("tax2_amount"), Precision(12, 2)] public decimal? Tax2Amount { get; init; }
    [Column("total"), Precision(12, 2)] public decimal? Total { get; init; }
    [Column("gift_amount"), Precision(12, 2)] public decimal? GiftAmount { get; init; }
    [Column("credit_amount"), Precision(12, 2)] public decimal? CreditAmount { get; init; }
    [Column("product_id")] public int? ProductId { get; init; }
    [Column("quantity")] public int? Quantity { get; init; }
    [Column("unit_price"), Precision(12, 2)] public decimal? UnitPrice { get; init; }
    [Column("line_total"), Precision(12, 2)] public decimal? LineTotal { get; init; }
}

public sealed class BookedVoucher
{
    [Column("outcome")] public required string Outcome { get; init; }
    [Column("booking_number")] public string? BookingNumber { get; init; }
    [Column("supplier_code")] public string? SupplierCode { get; init; }
    [Column("on_date")] public DateOnly? OnDate { get; init; }
}
