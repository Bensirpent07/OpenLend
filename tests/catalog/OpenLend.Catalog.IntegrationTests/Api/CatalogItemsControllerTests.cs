using System.Net;
using System.Net.Http.Json;

using Microsoft.EntityFrameworkCore;

using OpenLend.Catalog.Api.Dtos.CatalogItems;
using OpenLend.Catalog.Domain.CatalogItems;
using OpenLend.Catalog.IntegrationTests.Fixtures;

namespace OpenLend.Catalog.IntegrationTests.Api;

[Collection<CatalogIntegrationCollection>]
public sealed class CatalogItemsControllerTests(
    CatalogIntegrationFixture fixture)
    : IntegrationTestBase(fixture)
{
    [Fact]
    public async Task Post_WithValidRequest_ReturnsCreatedAndPersistsItem()
    {
        var ct = TestContext.Current.CancellationToken;

        var response = await Fixture.Client.PostAsJsonAsync(
            "/api/catalog/items",
            new
            {
                name = "Test Item",
                description = "Test Description"
            },
            ct);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        var responseBody =
            await response.Content.ReadFromJsonAsync<CatalogItemResponse>(
                cancellationToken: ct);

        Assert.NotNull(responseBody);
        Assert.NotEqual(Guid.Empty, responseBody.Id);
        Assert.Equal("Test Item", responseBody.Name);
        Assert.Equal("Test Description", responseBody.Description);
        Assert.True(responseBody.IsActive);

        Assert.Equal(
            $"/api/catalog/items/{responseBody.Id}",
            response.Headers.Location?.ToString());

        await using var dbContext = Fixture.CreateDbContext();

        var item = await dbContext.CatalogItems.SingleAsync(ct);

        Assert.Equal("Test Item", item.Name);
        Assert.Equal("Test Description", item.Description);
        Assert.True(item.IsActive);
    }

    [Fact]
    public async Task Post_WithBlankName_ReturnsBadRequest()
    {
        var ct = TestContext.Current.CancellationToken;

        var response = await Fixture.Client.PostAsJsonAsync(
            "/api/catalog/items",
            new
            {
                name = "   ",
                description = "Test Description"
            },
            ct);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);

        await using var dbContext = Fixture.CreateDbContext();

        Assert.Empty(await dbContext.CatalogItems.ToListAsync(ct));
    }

    [Fact]
    public async Task Get_WithValidId_ReturnsRequestedItem()
    {
        // Arrange
        var ct = TestContext.Current.CancellationToken;

        var result = CatalogItem.Create(
            "Cordless Drill",
            "18V drill");

        Assert.True(result.IsSuccess);

        var item = result.Value;

        await using (var dbContext = Fixture.CreateDbContext())
        {
            dbContext.CatalogItems.Add(item);
            await dbContext.SaveChangesAsync(ct);
        }

        // Act
        var response = await Fixture.Client.GetAsync(
            $"/api/catalog/items/{item.Id}",
            ct);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var responseBody =
            await response.Content.ReadFromJsonAsync<CatalogItemResponse>(
                cancellationToken: ct);

        Assert.NotNull(responseBody);
        Assert.Equal(item.Id, responseBody.Id);
        Assert.Equal(item.Name, responseBody.Name);
        Assert.Equal(item.Description, responseBody.Description);
        Assert.Equal(item.IsActive, responseBody.IsActive);
    }

    [Fact]
    public async Task Get_WithNonexistentId_ReturnsNotFound()
    {
        var ct = TestContext.Current.CancellationToken;
        var response = await Fixture.Client.GetAsync(
            $"/api/catalog/items/{Guid.NewGuid()}",
            ct);
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Put_WithValidRequest_UpdatesItem()
    {
        // Arrange
        var ct = TestContext.Current.CancellationToken;
        var result = CatalogItem.Create(
            "Cordless Drill",
            "18V drill");
        Assert.True(result.IsSuccess);
        var item = result.Value;
        await using (var dbContext = Fixture.CreateDbContext())
        {
            dbContext.CatalogItems.Add(item);
            await dbContext.SaveChangesAsync(ct);
        }

        // Act
        UpdateCatalogItemRequest updateRequest = new()
        {
            Name = "Updated Drill",
            Description = "Updated Description",
            IsActive = false
        };
        var response = await Fixture.Client.PutAsJsonAsync(
            $"/api/catalog/items/{item.Id}",
            updateRequest,
            ct);

        // Assert
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        await using var verificationContext = Fixture.CreateDbContext();
        var updatedItem = await verificationContext.CatalogItems.FindAsync([item.Id], ct);
        Assert.NotNull(updatedItem);
        Assert.Equal("Updated Drill", updatedItem.Name);
        Assert.Equal("Updated Description", updatedItem.Description);
        Assert.False(updatedItem.IsActive);
    }

    [Fact]
    public async Task Put_WithoutIsActive_ReturnsBadRequest()
    {
        var response = await Fixture.Client.PutAsJsonAsync(
            $"/api/catalog/items/{Guid.NewGuid()}",
            new { name = "Updated Drill", description = "Updated Description" },
            TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }
}
