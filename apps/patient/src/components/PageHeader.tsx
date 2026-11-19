import { useNavigate } from 'react-router';
import { useConfig } from '../lib/config';
import { Icon } from './Icon';
import { Pictogram } from './Pictogram';

/** Page title with a big Back button. */
export function PageHeader({ title, pictogram }: { title: string; pictogram?: string | null }) {
  const navigate = useNavigate();
  const { ui } = useConfig();
  return (
    <div className="mb-5 flex items-center gap-3">
      <button
        type="button"
        onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}
        className="btn-icon"
        aria-label={ui('nav.back')}
      >
        <Icon name="back" className="size-7" />
      </button>
      {pictogram && <Pictogram name={pictogram} className="size-10 text-brand" />}
      <h1 className="text-2xl leading-tight font-bold">{title}</h1>
    </div>
  );
}
