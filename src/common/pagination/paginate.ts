import { PageOptionsDto } from "./dto/page-options.dto";
import { PageDto } from "./dto/page.dto";

/**
 * Transforms an array of items into a paginated response.
 * @param items Array of items
 * @param dto Data Transfer Object for the pagination
 */
export async function paginate<
    TItem extends Record<string, any>,
    TDto extends PageOptionsDto & { startDate?: string; endDate?: string },
>(
    items: TItem[],
    dto: TDto,
): Promise<PageDto<TItem>> {
    const { page, limit, startDate, endDate, ...dtoFilters } = dto || {};

    const startBoundary = startDate
        ? new Date(`${startDate}T00:00:00.000Z`)
        : undefined;
    const endBoundary = endDate
        ? new Date(`${endDate}T23:59:59.999Z`)
        : undefined;

    const filteredItems = items.filter((item) => {
        if (startBoundary || endBoundary) {
            const startTime = new Date(item.start_time).getTime();
            if (startBoundary && startTime < startBoundary.getTime()) {
                return false;
            }
            if (endBoundary && startTime > endBoundary.getTime()) {
                return false;
            }
        }

        return Object.entries(dtoFilters).every(([key, value]) => {
            if (value === undefined || value === '') { // skips missing properties
                return true
            }
            return item[key] === value
        });
    });

    const start = (page - 1) * limit;
    const totalPages = Math.ceil(filteredItems.length / limit)
    const hasNextPage = page < totalPages

    return {
        data: filteredItems.slice(start, start + limit),
        pagination: {
            page: page,
            limit: limit,
            totalItems: filteredItems.length,
            totalPages: totalPages,
            hasNextPage: hasNextPage
        },
    };
}