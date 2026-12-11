using Ardalis.Result;

using OpenLend.Catalog.Domain.CatalogItems;

namespace OpenLend.Catalog.Application.CatalogItems;

public sealed class CatalogItemService(ICatalogItemRepository repository)
{
    public async Task<Result<CatalogItem>> CreateAsync(
        string name,
        string? description = null,
        CancellationToken ct = default)
    {
        var result = CatalogItem.Create(name, description);

        if (!result.IsSuccess)
        {
            return result;
        }

        await repository.AddAsync(result.Value, ct);

        return result;
    }

    public async Task<Result<CatalogItem>> GetByIdAsync(Guid id, CancellationToken ct)
    {
        var item = await repository.GetByIdAsync(id, ct);

        return item is null ? Result<CatalogItem>.NotFound() : Result<CatalogItem>.Success(item);
    }

    public async Task<Result> UpdateAsync(
        Guid id,
        string name,
        string? description,
        bool isActive,
        CancellationToken ct = default)
    {
        var item = await repository.GetByIdAsync(id, ct);
        if (item is null)
        {
            return Result.NotFound();
        }

        var result = item.Update(name, description, isActive);
        if (!result.IsSuccess)
        {
            return result;
        }

        await repository.SaveChangesAsync(ct);
        return result;
    }
}
