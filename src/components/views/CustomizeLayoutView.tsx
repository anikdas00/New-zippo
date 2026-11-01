import React from 'react';
import { HomeView } from './HomeView';

interface CustomizeLayoutViewProps {
  onBack?: () => void;
}

export function CustomizeLayoutView({ onBack }: CustomizeLayoutViewProps) {
  return (
    <HomeView
      onNavigate={() => {}}
      isLayoutMode={true}
      onExitLayoutMode={onBack}
    />
  );
}
