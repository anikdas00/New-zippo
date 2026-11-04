import React, { useState } from 'react';
import { useData } from '../context/DataContext';
import { GlassFuelBottle } from './GlassFuelBottle';
import { NewBottleModal } from './NewBottleModal';
import { CheckFuelLevelModal } from './CheckFuelLevelModal';

interface BottleCardProps {
  onOpenBottles: () => void;
  isDialogOpen?: boolean;
}

export function BottleCard({ onOpenBottles, isDialogOpen = false }: BottleCardProps) {
  const { activeBottle } = useData();
  const [isNewBottleModalOpen, setIsNewBottleModalOpen] = useState(false);
  const [isCheckFuelModalOpen, setIsCheckFuelModalOpen] = useState(false);

  return (
    <div className="w-full">
      <GlassFuelBottle
        bottle={activeBottle}
        onOpenNewBottle={() => setIsNewBottleModalOpen(true)}
        onOpenBottlesList={onOpenBottles}
        onCheckFuelLevel={() => setIsCheckFuelModalOpen(true)}
        isDialogOpen={isDialogOpen || isNewBottleModalOpen || isCheckFuelModalOpen}
      />

      <NewBottleModal
        isOpen={isNewBottleModalOpen}
        onClose={() => setIsNewBottleModalOpen(false)}
      />

      <CheckFuelLevelModal
        isOpen={isCheckFuelModalOpen}
        onClose={() => setIsCheckFuelModalOpen(false)}
        bottle={activeBottle}
      />
    </div>
  );
}
