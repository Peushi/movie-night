import { revalidatePath } from "next/cache";
import type { NextRequest } from "next/server";
import { jsonError, readJson, serverError } from "@/lib/http";
import { createReview, getMovie, getReviews, parseId } from "@/lib/movies";
import { validateReviewInput } from "@/lib/validate";

type Context = RouteContext<"/api/movies/[id]/reviews">;

// GET /api/movies/2/reviews: the reviews of one movie
export async function GET(_request: NextRequest, ctx: Context) {
  // 1. Valid id: 400
  const id = parseId((await ctx.params).id);
  if (id === null) return jsonError(400, "The id must be a positive whole number");

  try {
    // 2. The movie exists: 404
    if (!(await getMovie(id))) return jsonError(404, "Movie not found");
    // 3. 200 with the reviews
    return Response.json(await getReviews(id));
  } catch (err) {
    return serverError(err);
  }
}

// POST /api/movies/2/reviews with { "author", "rating", "text" }: 201 with the review
export async function POST(request: NextRequest, ctx: Context) {
  // 1. Valid id: 400
  const id = parseId((await ctx.params).id);
  if (id === null) return jsonError(400, "The id must be a positive whole number");

  // 2. Valid JSON: 400
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;

  // 3. Valid fields: 422
  const result = validateReviewInput(parsed.body);
  if (!result.ok) return jsonError(422, "Invalid review", result.fields);

  try {
    // 4. The movie exists: 404
    if (!(await getMovie(id))) return jsonError(404, "Movie not found");

    // 5. Write, then rebuild the static movie page so it shows the new review
    const review = await createReview(id, result.data);
    revalidatePath(`/movies/${id}`);

    // 6. 201, with the address of the new review
    return Response.json(review, {
      status: 201,
      headers: { Location: `/api/movies/${id}/reviews/${review.id}` },
    });
  } catch (err) {
    return serverError(err);
  }
}
