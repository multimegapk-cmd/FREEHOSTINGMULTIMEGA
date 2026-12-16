
import React from 'react';

interface BrandLogoProps {
  logoUrl?: string;
  storeName: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  logoUrl,
  storeName,
  size = 'md',
  className = '',
}) => {
  const heightClass = size === 'sm' ? 'h-7' : size === 'lg' ? 'h-11' : 'h-9';

  return (
    <img
      src={logoUrl?.trim() || '/brand/logo-icon.jpg'}
      alt={storeName || 'MULTI MEGA'}
      referrerPolicy="no-referrer"
      className={`${heightClass} w-auto max-w-[200px] object-contain ${className}`}
    />
  );
};
