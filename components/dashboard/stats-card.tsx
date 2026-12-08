"use client";

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LucideIcon } from 'lucide-react';
import { motion } from 'framer-motion';
import { fadeIn } from '@/lib/utils/animations';

/**
 * Props for the StatsCard component
 */
interface StatsCardProps {
  /** Title/label for the statistic */
  title: string;
  /** The statistic value to display */
  value: string | number;
  /** Optional description text */
  description?: string;
  /** Optional Lucide icon component */
  icon?: LucideIcon;
  /** Optional trend indicator */
  trend?: {
    /** Percentage change value */
    value: number;
    /** Whether the trend is positive (green) or negative (red) */
    isPositive: boolean;
  };
  /** Animation delay in seconds */
  delay?: number;
}

/**
 * Stats card component for displaying key metrics
 * 
 * Displays a statistic with optional icon, description, and trend indicator.
 * Includes smooth animations on mount with configurable delay.
 * 
 * @component
 * @example
 * ```tsx
 * <StatsCard
 *   title="Total Invoices"
 *   value={42}
 *   description="All time"
 *   icon={FileText}
 *   trend={{ value: 12, isPositive: true }}
 *   delay={0.1}
 * />
 * ```
 */

export function StatsCard({
  title,
  value,
  description,
  icon: Icon,
  trend,
  delay = 0,
}: StatsCardProps) {
  return (
    <motion.div
      variants={fadeIn}
      initial="hidden"
      animate="visible"
      transition={{ delay }}
    >
      <Card hover className="h-full">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">{title}</CardTitle>
          {Icon && (
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: delay + 0.2, type: "spring", stiffness: 200 }}
            >
              <Icon className="h-4 w-4 text-muted-foreground" />
            </motion.div>
          )}
        </CardHeader>
        <CardContent>
          <motion.div
            className="text-2xl font-bold"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: delay + 0.1 }}
          >
            {value}
          </motion.div>
          {description && (
            <p className="text-xs text-muted-foreground mt-1">{description}</p>
          )}
          {trend && (
            <motion.p
              className={`text-xs mt-1 ${
                trend.isPositive ? 'text-green-600' : 'text-red-600'
              }`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: delay + 0.3 }}
            >
              {trend.isPositive ? '+' : ''}
              {trend.value}% from last month
            </motion.p>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}
