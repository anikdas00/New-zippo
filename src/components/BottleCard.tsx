import React, { useState } from 'react';
import { useData } from '../context/DataContext';
import { GlassFuelBottle } from './GlassFuelBottle';
import { NewBottleModal } from './NewBottleModal';

interface BottleCardProps {
  onOpenBottles: () => void;
  isDialogOpen?: boolean;
}

export function BottleCard({ onOpenBottles, isDialogOpen = false }: BottleCardProps) {
  const { activeBottle } = useData();
  const [isNewBottleModalOpen, setIsNewBottleModalOpen] = useState(false);

  return (
    <div className="w-full">
      <GlassFuelBottle
        bottle={activeBottle}
        onOpenNewBottle={() => setIsNewBottleModalOpen(true)}
        onOpenBottlesList={onOpenBottles}
        isDialogOpen={isDialogOpen || isNewBottleModalOpen}
      />

      <NewBottleModal
        isOpen={isNewBottleModalOpen}
        onClose={() => setIsNewBottleModalOpen(false)}
      />
    </div>
  );
}
