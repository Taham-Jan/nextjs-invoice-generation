"use client";

import { motion } from "framer-motion";
import { fadeIn } from "@/lib/utils/animations";

interface PageTransitionProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Page transition wrapper component
 * Adds smooth fade-in animation when pages load
 */
export function PageTransition({ children, className }: PageTransitionProps) {
  return (
    <motion.div
      variants={fadeIn}
      initial="hidden"
      animate="visible"
      exit="exit"
      className={className}
    >
      {children}
    </motion.div>
  );
}
