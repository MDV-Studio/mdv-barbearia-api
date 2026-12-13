import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

export async function runPostmanCollection(modulePath: string, variables: Record<string, string>) {
  const workspace = resolve(__dirname, '../../../..');
  const path = resolve(workspace, 'postman/mdv-barbearia-api.postman_collection.json');
  const collection = JSON.parse(readFileSync(path, 'utf8'));
  const prefixes = ['09 - ', '10 - '];
  collection.item = collection.item.filter(({ name }: { name: string }) =>
    prefixes.some((prefix) => name.startsWith(prefix)),
  );
  if (collection.item.length !== prefixes.length) {
    throw new Error('Pastas da agenda e da reserva pública não encontradas na collection.');
  }
  const run = createRequire(__filename)(modulePath).run as (
    options: Record<string, unknown>,
    callback: (error: Error | null, summary: { run: { failures: { error: { message: string }; source: { name: string } }[] } }) => void,
  ) => void;

  await new Promise<void>((resolve, reject) => {
    run({
      collection,
      environment: { values: Object.entries(variables).map(([key, value]) => ({ key, value, enabled: true })) },
      reporters: [],
    }, (error, summary) => {
      if (error) {
        reject(error);
        return;
      }
      const failures = summary.run.failures.map(({ source, error }) => `${source.name}: ${error.message}`);
      if (failures.length) {
        reject(new Error(failures.join('\n')));
        return;
      }
      resolve();
    });
  });
}
