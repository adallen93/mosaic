import { useMosaic, download } from '../../hooks/useMosaicStore';
import { getRecoveryCopy } from '../../lib/storage';
import { hasOwnData } from '../../lib/selectors';
import { Notice } from '../shared/Notice';

function isUninstalledIos(): boolean {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent)
    // iPads ask for desktop sites, so they look like a Mac with a touch screen.
    || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const installed = window.matchMedia('(display-mode: standalone)').matches
    || ('standalone' in navigator && navigator.standalone === true);
  return ios && !installed;
}

export function Notices() {
  const { store, update } = useMosaic();
  const recovery = getRecoveryCopy();

  return (
    <>
      {recovery !== null && !store.hideRecoveryNotice && (
        <Notice onDismiss={() => update(s => { s.hideRecoveryNotice = true; })}>
          Mosaic couldn't read its saved data, so it kept a copy and started fresh.{' '}
          <button className="underline hover:text-stone-200 cursor-pointer" onClick={() => download(recovery, 'mosaic-recovered-copy.json')}>
            Download the copy
          </button>
        </Notice>
      )}
      {!store.hideInstallHint && isUninstalledIos() && (
        <Notice onDismiss={() => update(s => { s.hideInstallHint = true; })}>
          {hasOwnData(store)
            ? 'Mosaic can live on your home screen (Share, then Add to Home Screen). It starts empty there, so export a backup in Settings first, then import it in the installed app.'
            : 'Mosaic works best from your home screen: tap Share, then Add to Home Screen. It keeps separate data there, so do this before adding your own.'}
        </Notice>
      )}
    </>
  );
}
