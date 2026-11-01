import React from 'react';
import { motion, HTMLMotionProps } from 'framer-motion';

interface CardMotionProps extends HTMLMotionProps<'div'> {
  index?: number;
  clickable?: boolean;
  children: React.ReactNode;
}

export const CardMotion: React.FC<CardMotionProps> = ({
  index = 0,
  clickable = false,
  children,
  className = '',
  ...props
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        type: 'spring',
        stiffness: 300,
        damping: 24,
        delay: Math.min(index * 0.05, 0.3)
      }}
      whileTap={clickable ? { scale: 0.97 } : undefined}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
};

export const SkeletonShimmer: React.FC<{ className?: string }> = ({ className = 'h-24 w-full' }) => {
  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-slate-200/80 dark:bg-slate-800/60 ${className}`}
    >
      <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.8s_infinite] bg-gradient-to-r from-transparent via-white/20 dark:via-white/5 to-transparent" />
    </div>
  );
};
