import React from 'react';
import { byId } from '../plugins/registry';
import { useUi } from '../ui';
import PluginsHubSheet from './PluginsHubSheet';

/** The Plugins screen, or the page of whichever plugin was opened. */
export default function PageHost() {
  const page = useUi((s) => s.page);
  const close = useUi((s) => s.closePage);
  if (page === 'plugins') return <PluginsHubSheet onClose={close} />;
  const Page = page ? byId(page)?.page : undefined;
  return Page ? <Page onClose={close} /> : null;
}
