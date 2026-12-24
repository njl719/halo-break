import { arena } from "./arena";
import { multiplayer } from "./rooms";
import markup from "./arena.html";

type GameEnv = { DB: D1Database };

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === "/") {
      return new Response(markup, {
        headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" }
      });
    }
    if (pathname === "/api/arena") return arena(request, env.DB);
    if (pathname === "/api/room") return multiplayer(request, env.DB);
    return new Response("Not found", { status: 404 });
  }
} satisfies ExportedHandler<GameEnv>;
