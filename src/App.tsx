import { useCallback, useEffect, useState } from 'react';
import { usePath } from './lib/router';
import { listQrs, type SavedQr } from './lib/store';
import { Editor } from './screens/Editor';
import { Guide } from './screens/Guide';
import { Home } from './screens/Home';
import { Viewer } from './screens/Viewer';

export function App() {
  const path = usePath();
  const [qrs, setQrs] = useState<SavedQr[] | null>(null);
  const [failed, setFailed] = useState(false);

  const reload = useCallback(async () => {
    try {
      setQrs(await listQrs());
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => void reload(), [reload]);
  useEffect(() => {
    // In braces because newer browsers return a promise here, which React
    // would mistake for a cleanup function.
    window.scrollTo(0, 0);
  }, [path]);

  if (failed) {
    return (
      <main className="screen">
        <p className="notice notice-bad" role="alert">
          QR ko can’t open its storage on this phone. If you are in a private browsing window, open
          it in a normal one.
        </p>
      </main>
    );
  }
  if (!qrs) return null;

  if (path === '/add') return <Editor key="add" onChanged={reload} />;
  if (path === '/banks') return <Guide />;

  const [, id, action] = path.match(/^\/qr\/([^/]+)(\/change)?$/) ?? [];
  const qr = qrs.find((q) => q.id === id);
  if (qr && action) return <Editor key={qr.id} existing={qr} onChanged={reload} />;
  if (qr) return <Viewer key={qr.id} qr={qr} onChanged={reload} />;

  return <Home qrs={qrs} />;
}
