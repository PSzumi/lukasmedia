'use client';

interface ContractViewerProps {
  htmlContent: string;
  className?: string;
}

export default function ContractViewer({ htmlContent, className = '' }: ContractViewerProps) {
  return (
    <div
      className={`bg-white shadow-lg rounded-lg p-8 contract-content ${className}`}
      dangerouslySetInnerHTML={{ __html: htmlContent }}
    />
  );
}
