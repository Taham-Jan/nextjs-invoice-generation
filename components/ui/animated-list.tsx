"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { staggerContainer, staggerItem } from "@/lib/utils/animations";

interface AnimatedListProps {
  children: React.ReactNode;
  className?: string;
  stagger?: boolean;
}

export const AnimatedList: React.FC<AnimatedListProps> = ({
  children,
  className,
  stagger = true,
}) => {
  if (!stagger) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      variants={staggerContainer}
      initial="hidden"
      animate="visible"
    >
      {React.Children.map(children, (child, index) => (
        <motion.div key={index} variants={staggerItem}>
          {child}
        </motion.div>
      ))}
    </motion.div>
  );
};

AnimatedList.displayName = "AnimatedList";
