import { useEffect } from 'react';

interface MetaOptions {
  title: string;
  description?: string;
  ogType?: string;
}

export function updatePageMeta({ title, description, ogType = 'website' }: MetaOptions) {
  const fullTitle = `${title} | MedConsults`;
  document.title = fullTitle;

  // Description
  if (description) {
    let descMeta = document.querySelector('meta[name="description"]');
    if (!descMeta) {
      descMeta = document.createElement('meta');
      descMeta.setAttribute('name', 'description');
      document.head.appendChild(descMeta);
    }
    descMeta.setAttribute('content', description);
  }

  // OG Title
  let ogTitle = document.querySelector('meta[property="og:title"]');
  if (!ogTitle) {
    ogTitle = document.createElement('meta');
    ogTitle.setAttribute('property', 'og:title');
    document.head.appendChild(ogTitle);
  }
  ogTitle.setAttribute('content', fullTitle);

  // OG Description
  if (description) {
    let ogDesc = document.querySelector('meta[property="og:description"]');
    if (!ogDesc) {
      ogDesc = document.createElement('meta');
      ogDesc.setAttribute('property', 'og:description');
      document.head.appendChild(ogDesc);
    }
    ogDesc.setAttribute('content', description);
  }

  // OG Type
  let ogTypeMeta = document.querySelector('meta[property="og:type"]');
  if (!ogTypeMeta) {
    ogTypeMeta = document.createElement('meta');
    ogTypeMeta.setAttribute('property', 'og:type');
    document.head.appendChild(ogTypeMeta);
  }
  ogTypeMeta.setAttribute('content', ogType);
}

export function useDocumentMeta(title: string, description?: string) {
  useEffect(() => {
    updatePageMeta({ title, description });
  }, [title, description]);
}
