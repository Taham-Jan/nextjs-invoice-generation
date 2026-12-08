"use client";

import { motion } from "framer-motion";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { staggerContainer, staggerItem } from "@/lib/utils/animations";

/**
 * Loading skeleton for table rows
 */
export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <motion.div 
      className="space-y-2" 
      role="status" 
      aria-label="Loading table data"
      variants={staggerContainer}
      initial="hidden"
      animate="visible"
    >
      {Array.from({ length: rows }).map((_, i) => (
        <motion.div key={i} variants={staggerItem}>
          <Skeleton className="h-16 w-full" />
        </motion.div>
      ))}
      <span className="sr-only">Loading...</span>
    </motion.div>
  );
}

/**
 * Loading skeleton for cards
 */
export function CardSkeleton() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Card role="status" aria-label="Loading card content">
        <CardHeader>
          <Skeleton className="h-6 w-1/3" />
          <Skeleton className="h-4 w-2/3 mt-2" />
        </CardHeader>
        <CardContent>
          <motion.div 
            className="space-y-2"
            variants={staggerContainer}
            initial="hidden"
            animate="visible"
          >
            <motion.div variants={staggerItem}>
              <Skeleton className="h-4 w-full" />
            </motion.div>
            <motion.div variants={staggerItem}>
              <Skeleton className="h-4 w-5/6" />
            </motion.div>
            <motion.div variants={staggerItem}>
              <Skeleton className="h-4 w-4/6" />
            </motion.div>
          </motion.div>
        </CardContent>
        <span className="sr-only">Loading...</span>
      </Card>
    </motion.div>
  );
}

/**
 * Loading skeleton for form fields
 */
export function FormSkeleton({ fields = 4 }: { fields?: number }) {
  return (
    <div className="space-y-4">
      {Array.from({ length: fields }).map((_, i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-10 w-full" />
        </div>
      ))}
    </div>
  );
}

/**
 * Loading skeleton for dashboard stats
 */
export function StatsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <motion.div 
      className="grid gap-4 md:grid-cols-2 lg:grid-cols-3"
      variants={staggerContainer}
      initial="hidden"
      animate="visible"
    >
      {Array.from({ length: count }).map((_, i) => (
        <motion.div key={i} variants={staggerItem}>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-4" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-8 w-20" />
              <Skeleton className="h-3 w-32 mt-2" />
            </CardContent>
          </Card>
        </motion.div>
      ))}
    </motion.div>
  );
}

/**
 * Loading skeleton for page content
 */
export function PageSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-10 w-32" />
      </div>
      <Skeleton className="h-[400px] w-full" />
    </div>
  );
}
