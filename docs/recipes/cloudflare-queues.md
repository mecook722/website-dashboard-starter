# Recipe: Cloudflare Queues for Jobs

The default jobs backend is **BullMQ on Redis** (`BullMQRedisJobsLive` + the worker
consumer in `apps/worker`). Cloudflare Queues remain supported as an alternative,
but they need a Cloudflare Worker to consume the queue — which lives outside this
repo's `apps/worker` process — so they're documented here as a recipe rather than
wired into local dev.

## When to use it

Reach for Cloudflare Queues if you're already all-in on Cloudflare (Workers, R2,
Pages) and want the queue consumer to run at the edge instead of a long-running
Node/Bun worker. Otherwise prefer the Redis/BullMQ default.

## Producer side (this repo)

`resolveJobsLayer` selects `CloudflareQueueJobsLive` when `CLOUDFLARE_QUEUE_URL`
and `CLOUDFLARE_QUEUE_TOKEN` are set **and** `REDIS_URL` is not (Redis takes
precedence). The producer just POSTs each job to your queue's HTTP endpoint:

```bash
bun run secrets:declare CLOUDFLARE_QUEUE_URL --scope worker --description "Cloudflare Queue producer URL"
bun run secrets:declare CLOUDFLARE_QUEUE_TOKEN --scope worker --sensitive --description "Cloudflare Queue token"
```

(These are already declared in this starter — set real values to activate.)

## Consumer side (your Cloudflare Worker)

The consumer is a separate Cloudflare Worker you deploy with Wrangler. It binds the
queue and processes batches:

```ts
export default {
  async queue(batch: MessageBatch, env: Env): Promise<void> {
    for (const msg of batch.messages) {
      const job = msg.body as { type: string; data: Record<string, unknown> };
      // dispatch on job.type — mirror the handlers in apps/worker/src/handlers.ts
      msg.ack();
    }
  },
};
```

```toml
# wrangler.toml
[[queues.consumers]]
queue = "starter-jobs"
max_batch_size = 10
```

Keep the job `type` -> payload contract in sync with
`packages/jobs/src/registry.ts` so producer and consumer agree on shapes.

## Core mode

With neither `REDIS_URL` nor the Cloudflare queue vars set, jobs run inline
(`InlineJobsLive`) — no queue, no worker. That's the default.
