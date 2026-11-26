import { CategoriesSheet } from './categories/CategoriesSheet';
import { HistorySheet } from './history/HistorySheet';
import { CreateSheet } from './items/CreateSheet';
import { ItemDetails } from './items/ItemDetails';
import { ItemForm } from './items/ItemForm';
import { CompareSheet } from './scenarios/CompareSheet';
import { ReviewSheet } from './scenarios/ReviewSheet';
import { SearchSheet } from './search/SearchSheet';
import { SettingsSheet } from './settings/SettingsSheet';
import { ImpactSheet } from './simulation/ImpactSheet';
import { TimelinesSheet } from './timelines/TimelinesSheet';
import { useView } from '../state/hooks';

/** Renders the single active sheet (only one panel at a time keeps the scene visible). */
export function SheetHost({ onLoadDemo }: { onLoadDemo: () => void }) {
  const sheet = useView((s) => s.sheet);
  switch (sheet.type) {
    case 'none': return null;
    case 'create': return <CreateSheet />;
    case 'details': return <ItemDetails key={sheet.id} id={sheet.id} />;
    case 'edit': return <ItemForm key={`${sheet.id ?? 'new'}-${sheet.kind}`} id={sheet.id} kind={sheet.kind} />;
    case 'search': return <SearchSheet />;
    case 'timelines': return <TimelinesSheet />;
    case 'review': return <ReviewSheet key={sheet.scenarioId} scenarioId={sheet.scenarioId} />;
    case 'compare': return <CompareSheet scenarioIds={sheet.scenarioIds} />;
    case 'impact': return <ImpactSheet key={sheet.id} id={sheet.id} />;
    case 'categories': return <CategoriesSheet />;
    case 'history': return <HistorySheet />;
    case 'settings': return <SettingsSheet onLoadDemo={onLoadDemo} />;
  }
}
