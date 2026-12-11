namespace OpenLend.Catalog.Api.Dtos.CatalogItems;

public class UpdateCatalogItemRequest
{
    public string Name { get; set; } = string.Empty;

    public string? Description { get; set; }

    public required bool IsActive { get; set; }
}