/// <reference types="@cloudflare/workers-types" />

export interface Env {
    MY_KV: KVNamespace;
    DB: D1Database;
    HYPERDRIVE: Hyperdrive;
}

export default {
    async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
        const url = new URL(request.url);

        if (url.pathname === '/favicon.ico') {
            return new Response(null, { status: 404 });
        }

        try {
            // 1. Test KV
            await env.MY_KV.put('last_visit', new Date().toISOString());
            const lastVisit = await env.MY_KV.get('last_visit');

            // 2. Test D1
            // Creating a dummy table just to show interaction
            await env.DB.exec(`CREATE TABLE IF NOT EXISTS requests (id INTEGER PRIMARY KEY, time TEXT)`);
            await env.DB.prepare('INSERT INTO requests (time) VALUES (?)').bind(new Date().toISOString()).run();
            const { results } = await env.DB.prepare('SELECT count(*) as count FROM requests').all();

            // 3. Test Hyperdrive
            // Hyperdrive provides a connection string you can use with standard Postgres drivers
            // For this example, we'll just read its properties to confirm the binding exists
            const hyperdriveConnectionString = env.HYPERDRIVE.connectionString;

            return new Response(
                JSON.stringify({
                    message: "Hello World! Cloudflare setup is working locally.",
                    kv: {
                        lastVisit
                    },
                    d1: {
                        totalRequests: results[0].count
                    },
                    hyperdrive: {
                        connectionStringPreview: hyperdriveConnectionString ? "configured" : "missing"
                    }
                }, null, 2),
                { headers: { 'content-type': 'application/json' } }
            );
        } catch (error: any) {
            return new Response(`Error: ${error.message}`, { status: 500 });
        }
    },
};
