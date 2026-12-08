"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FileText, Building2, Package } from 'lucide-react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { staggerContainer, staggerItem } from '@/lib/utils/animations';

export function QuickActions() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Quick Actions</CardTitle>
        <CardDescription>Common tasks to get you started</CardDescription>
      </CardHeader>
      <CardContent>
        <motion.div 
          className="grid gap-4 sm:grid-cols-3"
          variants={staggerContainer}
          initial="hidden"
          animate="visible"
        >
          <motion.div variants={staggerItem}>
            <Button asChild className="h-auto flex-col gap-2 py-4 w-full">
              <Link href="/invoices/new">
                <FileText className="h-6 w-6" />
                <span className="text-sm font-medium">Create Invoice</span>
              </Link>
            </Button>
          </motion.div>
          <motion.div variants={staggerItem}>
            <Button asChild variant="outline" className="h-auto flex-col gap-2 py-4 w-full">
              <Link href="/companies">
                <Building2 className="h-6 w-6" />
                <span className="text-sm font-medium">Manage Companies</span>
              </Link>
            </Button>
          </motion.div>
          <motion.div variants={staggerItem}>
            <Button asChild variant="outline" className="h-auto flex-col gap-2 py-4 w-full">
              <Link href="/products">
                <Package className="h-6 w-6" />
                <span className="text-sm font-medium">Manage Products</span>
              </Link>
            </Button>
          </motion.div>
        </motion.div>
      </CardContent>
    </Card>
  );
}
