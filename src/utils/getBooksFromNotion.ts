import { NOTION_DB, NOTION_KEY } from "astro:env/server";
import { AssetCache } from "@11ty/eleventy-fetch";
import { Client } from "@notionhq/client";

const notion = new Client({
    auth: NOTION_KEY,
});

export type Book = {
    bookIsFrench: boolean;
    bookIsAudio: boolean;
    bookTitle: string;
    bookAuthor: string;
    finishedDate: string;
    thumbnail: string;
    rating: number;
};

type Grouping = Record<string, Book[]>;

export type GroupedBooks = Grouping[];

export const getBooksFromNotion = async (): Promise<Array<Book>> => {
    try {
        // check if in cache here.
        // Pass in your unique custom cache key
        const asset = new AssetCache("notion_book_list");

        // check if the cache is fresh within the last day
        if (asset.isCacheValid("1d")) {
            // if so, return the cached value
            return asset.getCachedValue();
        }

        const database = await notion.databases.retrieve({
            database_id: NOTION_DB,
        });

        const { results } = await notion.dataSources.query({
            // @ts-expect-error
            data_source_id: database.data_sources[0].id,
        });

        // Go through the list and get the thumbnail for each image;
        const list = results.map(async (book: any) => {
            const bookTitle =
                book.properties.Name.title[0]?.plain_text ?? "unknown title";
            const bookAuthor =
                book.properties?.Author.rich_text[0]?.plain_text ??
                "unknown author";

            const finishedDate =
                book.properties["Date Finished"]?.date?.start || "";
            const rating = book.properties["Rating (out of 10)"]?.select?.name;
            let thumbnail = book.properties?.Image?.url ?? null;
            const bookIsFrench = book.properties?.French?.checkbox;
            const bookIsAudio = book.properties?.["Audio Book"]?.checkbox;

            // if we don't have the thumbnail, call googleBookSearch to get from API
            if (!thumbnail) {
                // thumbnail = await googleBookSearch(bookTitle, bookAuthor);
                thumbnail = "";
            }

            return {
                bookIsFrench,
                bookIsAudio,
                bookTitle,
                bookAuthor,
                finishedDate,
                thumbnail: thumbnail?.replaceAll("http:", "https:"),
                rating: Number(rating),
            };
        });

        const books = await Promise.all(list);

        const sortedBooks = books
            .filter(({ finishedDate }: { finishedDate: string }) => {
                return finishedDate !== "";
            })
            .sort((a: any, b: any) => {
                const aDate = a.finishedDate;
                const bDate = b.finishedDate;

                return Temporal.PlainDate.compare(bDate, aDate);
            });

        await asset.save(sortedBooks, "json");

        return sortedBooks;
    } catch (error) {
        console.error("error in getting books", error);

        return [];
    }
};
