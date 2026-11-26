import React, { useMemo } from 'react';
import { getBrandLogoSvg, findBrand } from '../data/carBrandsData';

/**
 * Componente que renderiza o mini-logo vetorial da marca do veículo
 * @param {string} make - Nome da marca (ex: "Chevrolet", "Volkswagen", "Fiat", "Peugeot")
 * @param {number} size - Tamanho em pixels (largura/altura, padrão 22)
 * @param {string} className - Classes CSS adicionais
 * @param {object} style - Estilos inline adicionais
 * @param {boolean} showTooltip - Se deve exibir tooltip nativo com o nome da marca
 */
export default function BrandLogo({
  make = '',
  size = 22,
  className = '',
  style = {},
  showTooltip = true,
}) {
  const brand = useMemo(() => findBrand(make), [make]);
  const svgHtml = useMemo(() => getBrandLogoSvg(make), [make]);

  return (
    <span
      className={`brand-logo-badge ${className}`}
      title={showTooltip && (brand ? brand.name : make || 'Veículo')}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: size,
        height: size,
        minWidth: size,
        minHeight: size,
        borderRadius: 4,
        overflow: 'hidden',
        verticalAlign: 'middle',
        flexShrink: 0,
        ...style,
      }}
      dangerouslySetInnerHTML={{ __html: svgHtml }}
    />
  );
}

