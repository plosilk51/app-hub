import { useState } from 'react';
import { Button, CheckIcon } from '../../core/ui';
import { addPage, deletePage, renamePage } from './logic/board';
import { Sheet } from './Sheet';
import { SyncSection } from './SyncSection';
import type { SyncState } from './useDriveSync';
import type { LifeBoardData, Page } from './types';

interface Props {
  data: LifeBoardData;
  page: Page;
  update: (fn: (d: LifeBoardData) => LifeBoardData) => Promise<unknown>;
  onSwitch: (pageId: string) => void;
  onClose: () => void;
  sync: { state: SyncState; markdown: string; syncNow: () => void };
}

export function PagesSheet({ data, page, update, onSwitch, onClose, sync }: Props) {
  const [name, setName] = useState('');
  const [armDelete, setArmDelete] = useState(false);
  const counts = new Map<string, number>();
  for (const it of Object.values(data.items)) counts.set(it.pageId, (counts.get(it.pageId) ?? 0) + 1);

  const add = () => {
    const v = name.trim();
    if (!v) return;
    setName('');
    void update((d) => addPage(d, v));
    onClose();
  };

  return (
    <Sheet label="Pages" onClose={onClose} head={<h2 className="lb-sheet__title">Pages</h2>}>
      <div className="lb-pages" onClickCapture={(e) => !(e.target as Element).closest('.lb-del') && setArmDelete(false)}>
        {data.pages.map((p) => {
          const n = counts.get(p.id) ?? 0;
          return (
            <button
              key={p.id}
              type="button"
              className="lb-pagerow"
              aria-current={p.id === page.id ? 'page' : undefined}
              onClick={() => onSwitch(p.id)}
            >
              <span className="lb-pagerow__on">{p.id === page.id && <CheckIcon size={20} />}</span>
              <span className="lb-pagerow__name">{p.name}</span>
              <span className="lb-pagerow__count">
                {n} {n === 1 ? 'item' : 'items'}
              </span>
            </button>
          );
        })}
        <div className="lb-addrow">
          <input
            className="lb-input"
            placeholder="New page, e.g. a project"
            aria-label="New page name"
            enterKeyHint="done"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                add();
              }
            }}
          />
          <Button className="lb-addpage" onClick={add}>
            Add page
          </Button>
        </div>

        <h3 className="lb-h3">This page</h3>
        <input
          key={page.id}
          className="lb-input lb-input--block"
          defaultValue={page.name}
          aria-label="Rename this page"
          onChange={(e) => {
            const v = e.target.value;
            void update((d) => renamePage(d, page.id, v));
          }}
        />
        {data.pages.length > 1 && (
          <div className="lb-foot">
            <button
              type="button"
              className={`lb-del ${armDelete ? 'lb-armed' : ''}`}
              onClick={() => {
                if (!armDelete) {
                  setArmDelete(true);
                  return;
                }
                setArmDelete(false);
                void update((d) => deletePage(d, page.id));
                onClose();
              }}
            >
              {armDelete ? 'Tap again to delete this page' : 'Delete this page'}
            </button>
          </div>
        )}
        <SyncSection data={data} sync={sync} update={update} />
      </div>
    </Sheet>
  );
}
