"use client";

import * as React from "react";
import { motion, type HTMLMotionProps } from "framer-motion";
import { Card, type CardProps } from "./card";
import { fadeIn, slideUp } from "@/lib/utils/animations";

interface AnimatedCardProps extends Omit<CardProps, "ref"> {
  animation?: "fade" | "slide" | "none";
  delay?: number;
  hover?: boolean;
}

const AnimatedCard = React.forwardRef<
  HTMLDivElement,
  AnimatedCardProps & HTMLMotionProps<"div">
>(({ animation = "fade", delay = 0, hover = true, className, children, ...props }, ref) => {
  const variants = animation === "slide" ? slideUp : animation === "fade" ? fadeIn : undefined;

  return (
    <motion.div
      ref={ref}
      initial={variants ? "hidden" : undefined}
      animate={variants ? "visible" : undefined}
      exit={variants ? "exit" : undefined}
      variants={variants}
      transition={delay ? { delay } : undefined}
      whileHover={hover ? { y: -4, transition: { duration: 0.2 } } : undefined}
      className={className}
      {...props}
    >
      <Card className="h-full transition-shadow duration-200 hover:shadow-lg">
        {children}
      </Card>
    </motion.div>
  );
});

AnimatedCard.displayName = "AnimatedCard";

export { AnimatedCard };
