import React from 'react';
import { FocusGuard } from '../../../modules/focus-guard';
import KeywordSection from '../../components/KeywordSection';
import StudySection from '../../components/StudySection';
import WebBlockSection from '../../components/WebBlockSection';

/** shield.sections, drawn only when Shield+ is installed (Full). */
export default function ShieldSections({ locked }: { locked: boolean }) {
  return (
    <>
      <StudySection locked={locked} />
      {FocusGuard.available ? <WebBlockSection locked={locked} focusLocked={locked} /> : null}
      <KeywordSection locked={locked} />
    </>
  );
}
