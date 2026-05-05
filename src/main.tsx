/**
 * Copyright (c) 2026 Custom Agile LLC. All rights reserved.
 */

import '@customagile/widget-ai/styles/rally-app-tokens.css';
import { createRoot } from 'react-dom/client';
import React from 'react';
import { DEFAULT_RALLY_CONTEXT } from '@customagile/widget-ai/types/rally-context';
import type { RallyContext } from '@customagile/widget-ai/types/rally-context';
import App from './App';
import { mockProvider, mockContext } from './mock-data';
import { createRallyProvider } from './data-provider';

declare const $RallyContext: RallyContext | undefined;

const useMock = typeof __USE_MOCK__ !== 'undefined'
  ? __USE_MOCK__
  : !new URLSearchParams(window.location.search).has('live');

const rallyContext: RallyContext = (!useMock && typeof $RallyContext !== 'undefined')
  ? $RallyContext
  : useMock ? mockContext : DEFAULT_RALLY_CONTEXT;

const data = useMock ? mockProvider : createRallyProvider(rallyContext);

createRoot(document.getElementById('root')!).render(
  <App rallyContext={rallyContext} data={data} isMock={useMock} />,
);
