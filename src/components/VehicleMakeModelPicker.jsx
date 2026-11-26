import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  CAR_BRANDS,
  POPULAR_BRANDS,
  findBrand,
  getModelsForBrand,
  searchBrands,
  searchModels,
  normalizeSearch,
} from '../data/carBrandsData';
import BrandLogo from './BrandLogo';

/**
 * Componente Seletor de Marca com Autocomplete, Mini-logos e Busca
 */
export function BrandSelect({
  value = '',
  onChange,
  onSelectBrand,
  required = false,
  label = 'Marca *',
  placeholder = 'Selecione ou digite a marca...',
  disabled = false,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  // Fecha dropdown ao clicar fora
  useEffect(() => {
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Lista de marcas filtradas
  const filteredBrands = useMemo(() => {
    if (!value || !value.trim()) return CAR_BRANDS;
    return searchBrands(value);
  }, [value]);

  const recognizedBrand = useMemo(() => findBrand(value), [value]);

  const handleSelect = (brand) => {
    onChange?.(brand.name);
    onSelectBrand?.(brand);
    setIsOpen(false);
  };

  const handleKeyDown = (e) => {
    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'Enter') {
        setIsOpen(true);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => Math.min(prev + 1, filteredBrands.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightedIndex >= 0 && highlightedIndex < filteredBrands.length) {
        handleSelect(filteredBrands[highlightedIndex]);
      } else if (filteredBrands.length > 0) {
        handleSelect(filteredBrands[0]);
      } else {
        setIsOpen(false);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  return (
    <div className="form-group vehicle-select-form-group" ref={containerRef} style={{ position: 'relative' }}>
      {label && <label>{label}</label>}
      <div className="vehicle-input-wrapper" style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        {/* Mini Logo da Marca à Esquerda do Input */}
        <div
          style={{
            position: 'absolute',
            left: 10,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
            zIndex: 2,
          }}
        >
          <BrandLogo make={value} size={22} showTooltip={false} />
        </div>

        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => {
            onChange?.(e.target.value);
            setIsOpen(true);
            setHighlightedIndex(0);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          style={{
            paddingLeft: 40,
            paddingRight: value ? 56 : 32,
            width: '100%',
          }}
          autoComplete="off"
        />

        {/* Botão de Limpar e Indicador de Dropdown */}
        <div
          style={{
            position: 'absolute',
            right: 10,
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            zIndex: 2,
          }}
        >
          {value && !disabled && (
            <button
              type="button"
              onClick={() => {
                onChange?.('');
                setIsOpen(true);
                inputRef.current?.focus();
              }}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--text-muted)',
                fontSize: 16,
                cursor: 'pointer',
                padding: '2px 4px',
                lineHeight: 1,
              }}
              title="Limpar marca"
            >
              ×
            </button>
          )}
          <span
            onClick={() => setIsOpen(!isOpen)}
            style={{
              color: 'var(--text-muted)',
              fontSize: 11,
              cursor: 'pointer',
              userSelect: 'none',
              transform: isOpen ? 'rotate(180deg)' : 'none',
              transition: 'transform 0.2s',
            }}
          >
            ▼
          </span>
        </div>
      </div>

      {/* DROPDOWN FLUTUANTE DE MARCAS */}
      {isOpen && !disabled && (
        <div
          className="vehicle-dropdown-menu"
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            background: 'var(--bg-card, #12121A)',
            border: '1px solid var(--border-light, #3A3A4A)',
            borderRadius: 'var(--radius, 10px)',
            boxShadow: '0 12px 32px rgba(0,0,0,0.65)',
            zIndex: 1000,
            maxHeight: 340,
            overflowY: 'auto',
            padding: 8,
          }}
        >
          {/* Se o campo estiver vazio ou busca curta, mostra o grid de marcas mais populares */}
          {(!value || value.trim().length <= 1) && (
            <div style={{ marginBottom: 12 }}>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  color: 'var(--gold, #F5A623)',
                  padding: '4px 8px 6px',
                  letterSpacing: '0.04em',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span>Marcas Mais Populares</span>
                <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>Toque para selecionar</span>
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(105px, 1fr))',
                  gap: 6,
                  padding: '2px 4px',
                }}
              >
                {POPULAR_BRANDS.map((b) => {
                  const isSelected = recognizedBrand?.id === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => handleSelect(b)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '6px 8px',
                        background: isSelected
                          ? 'rgba(245, 166, 35, 0.18)'
                          : 'var(--bg-surface, #16161F)',
                        border: isSelected
                          ? '1px solid var(--gold, #F5A623)'
                          : '1px solid var(--border, #2A2A3A)',
                        borderRadius: 6,
                        color: isSelected ? 'var(--gold-light, #FFD60A)' : 'var(--text, #F0F0F5)',
                        fontSize: 12,
                        fontWeight: isSelected ? 600 : 500,
                        cursor: 'pointer',
                        textAlign: 'left',
                        transition: 'all 0.15s ease',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.borderColor = 'var(--gold, #F5A623)';
                        e.currentTarget.style.background = 'rgba(245, 166, 35, 0.12)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.borderColor = isSelected
                          ? 'var(--gold, #F5A623)'
                          : 'var(--border, #2A2A3A)';
                        e.currentTarget.style.background = isSelected
                          ? 'rgba(245, 166, 35, 0.18)'
                          : 'var(--bg-surface, #16161F)';
                      }}
                    >
                      <BrandLogo make={b.id} size={20} showTooltip={false} />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {b.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Lista completa / filtrada */}
          <div>
            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                textTransform: 'uppercase',
                color: 'var(--text-secondary, #8B8BA0)',
                padding: '4px 8px 6px',
                letterSpacing: '0.04em',
                display: 'flex',
                justifyContent: 'space-between',
              }}
            >
              <span>{value ? 'Marcas Encontradas' : 'Todas as Marcas (A-Z)'}</span>
              <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                {filteredBrands.length} marcas
              </span>
            </div>

            {filteredBrands.length === 0 ? (
              <div
                style={{
                  padding: '16px 12px',
                  textAlign: 'center',
                  color: 'var(--text-muted)',
                  fontSize: 13,
                }}
              >
                <div>Nenhuma marca encontrada para "{value}".</div>
                <div style={{ fontSize: 11, marginTop: 4, color: 'var(--text-secondary)' }}>
                  Pode prosseguir digitando a marca personalizada se desejar.
                </div>
              </div>
            ) : (
              filteredBrands.map((b, idx) => {
                const isSelected = recognizedBrand?.id === b.id;
                const isHighlighted = idx === highlightedIndex;

                return (
                  <div
                    key={b.id}
                    onClick={() => handleSelect(b)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      borderRadius: 6,
                      cursor: 'pointer',
                      background: isHighlighted || isSelected
                        ? 'rgba(43, 127, 255, 0.15)'
                        : 'transparent',
                      borderLeft: isSelected
                        ? '3px solid var(--gold, #F5A623)'
                        : isHighlighted
                        ? '3px solid var(--blue, #2B7FFF)'
                        : '3px solid transparent',
                      transition: 'background 0.15s',
                    }}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <BrandLogo make={b.id} size={24} showTooltip={false} />
                      <span
                        style={{
                          fontSize: 13,
                          fontWeight: isSelected ? 700 : 500,
                          color: isSelected ? 'var(--gold, #F5A623)' : 'var(--text, #F0F0F5)',
                        }}
                      >
                        {b.name}
                      </span>
                    </div>

                    <span
                      style={{
                        fontSize: 11,
                        color: 'var(--text-muted)',
                        background: 'var(--bg-surface, #16161F)',
                        padding: '2px 8px',
                        borderRadius: 10,
                        border: '1px solid var(--border, #2A2A3A)',
                      }}
                    >
                      {b.models.length} modelos
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Componente Seletor de Modelo com Autocomplete e Filtro Dinâmico por Marca
 */
export function ModelSelect({
  brand = '',
  value = '',
  onChange,
  onSelectBrand,
  required = false,
  label = 'Modelo *',
  placeholder = '',
  disabled = false,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  const recognizedBrand = useMemo(() => findBrand(brand), [brand]);
  const brandModels = useMemo(() => getModelsForBrand(brand), [brand]);

  // Modelos mais frequentes caso nenhuma marca esteja selecionada
  const popularCrossModels = useMemo(() => [
    { model: 'Gol', make: 'Volkswagen' },
    { model: 'Onix', make: 'Chevrolet' },
    { model: 'Palio', make: 'Fiat' },
    { model: 'Strada', make: 'Fiat' },
    { model: 'HB20', make: 'Hyundai' },
    { model: 'Corolla', make: 'Toyota' },
    { model: 'Civic', make: 'Honda' },
    { model: 'Ka', make: 'Ford' },
    { model: 'Fiesta', make: 'Ford' },
    { model: 'Corsa', make: 'Chevrolet' },
    { model: 'Uno', make: 'Fiat' },
    { model: 'Fox', make: 'Volkswagen' },
    { model: 'Compass', make: 'Jeep' },
    { model: 'Renegade', make: 'Jeep' },
    { model: 'Kwid', make: 'Renault' },
    { model: 'Sandero', make: 'Renault' },
    { model: 'Polo', make: 'Volkswagen' },
    { model: 'T-Cross', make: 'Volkswagen' },
    { model: 'Tracker', make: 'Chevrolet' },
    { model: 'S10', make: 'Chevrolet' },
    { model: 'Hilux', make: 'Toyota' },
    { model: 'Creta', make: 'Hyundai' },
    { model: '208', make: 'Peugeot' },
    { model: 'C3', make: 'Citroën' },
    { model: 'Saveiro', make: 'Volkswagen' },
  ], []);

  // Fecha dropdown ao clicar fora
  useEffect(() => {
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Modelos filtrados pela busca
  const filteredModels = useMemo(() => {
    if (brandModels && brandModels.length > 0) {
      if (!value || !value.trim()) return brandModels;
      return searchModels(brand, value);
    }

    // Se nenhuma marca foi selecionada mas o usuário começou a digitar o modelo
    if (value && value.trim()) {
      const q = normalizeSearch(value);
      const matches = [];
      CAR_BRANDS.forEach((b) => {
        b.models.forEach((m) => {
          if (normalizeSearch(m).includes(q)) {
            matches.push({ model: m, make: b.name });
          }
        });
      });
      return matches;
    }

    return [];
  }, [brand, brandModels, value]);

  const defaultPlaceholder = recognizedBrand
    ? `Ex: ${brandModels[0] || 'Onix'}, ${brandModels[1] || 'Tracker'}...`
    : 'Selecione a marca ou digite o modelo...';

  const handleSelectModel = (modelName, modelMake = null) => {
    onChange?.(modelName);
    if (modelMake && (!brand || !brand.trim())) {
      onSelectBrand?.(modelMake);
    }
    setIsOpen(false);
  };

  const handleKeyDown = (e) => {
    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'Enter') {
        setIsOpen(true);
      }
      return;
    }

    const count = recognizedBrand ? filteredModels.length : (filteredModels.length || popularCrossModels.length);

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => Math.min(prev + 1, count - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (recognizedBrand && filteredModels.length > 0) {
        const idx = highlightedIndex >= 0 ? highlightedIndex : 0;
        handleSelectModel(filteredModels[idx]);
      } else if (!recognizedBrand && filteredModels.length > 0) {
        const idx = highlightedIndex >= 0 ? highlightedIndex : 0;
        const item = filteredModels[idx];
        handleSelectModel(item.model, item.make);
      } else {
        setIsOpen(false);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  return (
    <div className="form-group vehicle-select-form-group" ref={containerRef} style={{ position: 'relative' }}>
      {label && <label>{label}</label>}
      <div className="vehicle-input-wrapper" style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => {
            onChange?.(e.target.value);
            setIsOpen(true);
            setHighlightedIndex(0);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder || defaultPlaceholder}
          required={required}
          disabled={disabled}
          style={{
            paddingRight: value ? 56 : 32,
            width: '100%',
          }}
          autoComplete="off"
        />

        {/* Botão de Limpar e Indicador de Dropdown */}
        <div
          style={{
            position: 'absolute',
            right: 10,
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            zIndex: 2,
          }}
        >
          {value && !disabled && (
            <button
              type="button"
              onClick={() => {
                onChange?.('');
                setIsOpen(true);
                inputRef.current?.focus();
              }}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--text-muted)',
                fontSize: 16,
                cursor: 'pointer',
                padding: '2px 4px',
                lineHeight: 1,
              }}
              title="Limpar modelo"
            >
              ×
            </button>
          )}
          <span
            onClick={() => setIsOpen(!isOpen)}
            style={{
              color: 'var(--text-muted)',
              fontSize: 11,
              cursor: 'pointer',
              userSelect: 'none',
              transform: isOpen ? 'rotate(180deg)' : 'none',
              transition: 'transform 0.2s',
            }}
          >
            ▼
          </span>
        </div>
      </div>

      {/* DROPDOWN FLUTUANTE DE MODELOS */}
      {isOpen && !disabled && (
        <div
          className="vehicle-dropdown-menu"
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            background: 'var(--bg-card, #12121A)',
            border: '1px solid var(--border-light, #3A3A4A)',
            borderRadius: 'var(--radius, 10px)',
            boxShadow: '0 12px 32px rgba(0,0,0,0.65)',
            zIndex: 1000,
            maxHeight: 320,
            overflowY: 'auto',
            padding: 8,
          }}
        >
          {/* Caso 1: A marca ESTÁ selecionada */}
          {recognizedBrand ? (
            <div>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  color: 'var(--gold, #F5A623)',
                  padding: '4px 8px 6px',
                  letterSpacing: '0.04em',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderBottom: '1px solid var(--border, #2A2A3A)',
                  marginBottom: 6,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <BrandLogo make={recognizedBrand.id} size={18} showTooltip={false} />
                  <span>Modelos {recognizedBrand.name}</span>
                </div>
                <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                  {filteredModels.length} de {brandModels.length}
                </span>
              </div>

              {filteredModels.length === 0 ? (
                <div
                  style={{
                    padding: '16px 12px',
                    textAlign: 'center',
                    color: 'var(--text-muted)',
                    fontSize: 13,
                  }}
                >
                  <div>Nenhum modelo padrão com o nome "{value}".</div>
                  <div style={{ fontSize: 11, marginTop: 4, color: 'var(--text-secondary)' }}>
                    Você pode salvar esse modelo personalizado normalmente.
                  </div>
                </div>
              ) : (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))',
                    gap: 6,
                    padding: '2px 4px',
                  }}
                >
                  {filteredModels.map((m, idx) => {
                    const isSelected = value && normalizeSearch(value) === normalizeSearch(m);
                    const isHighlighted = idx === highlightedIndex;

                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => handleSelectModel(m)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          padding: '8px 10px',
                          background: isSelected
                            ? 'rgba(245, 166, 35, 0.2)'
                            : isHighlighted
                            ? 'rgba(43, 127, 255, 0.15)'
                            : 'var(--bg-surface, #16161F)',
                          border: isSelected
                            ? '1px solid var(--gold, #F5A623)'
                            : isHighlighted
                            ? '1px solid var(--blue, #2B7FFF)'
                            : '1px solid var(--border, #2A2A3A)',
                          borderRadius: 6,
                          color: isSelected ? 'var(--gold-light, #FFD60A)' : 'var(--text, #F0F0F5)',
                          fontSize: 12.5,
                          fontWeight: isSelected ? 700 : 500,
                          cursor: 'pointer',
                          textAlign: 'left',
                          transition: 'all 0.15s ease',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                        onMouseEnter={() => setHighlightedIndex(idx)}
                      >
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{m}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* Caso 2: Nenhuma marca selecionada ainda */
            <div>
              <div
                style={{
                  padding: '6px 10px 10px',
                  background: 'rgba(245, 166, 35, 0.08)',
                  borderRadius: 6,
                  border: '1px solid rgba(245, 166, 35, 0.2)',
                  fontSize: 12,
                  color: 'var(--gold-light, #FFD60A)',
                  marginBottom: 10,
                }}
              >
                💡 <strong>Dica:</strong> Selecione a <strong>Marca</strong> primeiro para ver todos os modelos oficiais, ou escolha um modelo popular abaixo:
              </div>

              {value && filteredModels.length > 0 ? (
                <div>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: 'var(--text-secondary, #8B8BA0)',
                      padding: '4px 8px 6px',
                      textTransform: 'uppercase',
                    }}
                  >
                    Modelos correspondentes
                  </div>
                  {filteredModels.slice(0, 15).map((item, idx) => (
                    <div
                      key={`${item.make}-${item.model}`}
                      onClick={() => handleSelectModel(item.model, item.make)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '8px 12px',
                        borderRadius: 6,
                        cursor: 'pointer',
                        background: idx === highlightedIndex ? 'rgba(43, 127, 255, 0.15)' : 'transparent',
                        transition: 'background 0.15s',
                      }}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                    >
                      <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text, #F0F0F5)' }}>
                        {item.model}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{item.make}</span>
                        <BrandLogo make={item.make} size={18} showTooltip={false} />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: 'var(--text-secondary, #8B8BA0)',
                      padding: '4px 8px 6px',
                      textTransform: 'uppercase',
                    }}
                  >
                    Modelos Mais Comuns
                  </div>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(135px, 1fr))',
                      gap: 6,
                    }}
                  >
                    {popularCrossModels.map((item) => (
                      <button
                        key={`${item.make}-${item.model}`}
                        type="button"
                        onClick={() => handleSelectModel(item.model, item.make)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 6,
                          padding: '6px 8px',
                          background: 'var(--bg-surface, #16161F)',
                          border: '1px solid var(--border, #2A2A3A)',
                          borderRadius: 6,
                          color: 'var(--text, #F0F0F5)',
                          fontSize: 12,
                          cursor: 'pointer',
                          textAlign: 'left',
                        }}
                      >
                        <span style={{ fontWeight: 600 }}>{item.model}</span>
                        <BrandLogo make={item.make} size={16} showTooltip={false} />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Componente unificado com os campos Marca e Modelo prontos para encaixe
 */
export default function VehicleMakeModelFields({
  make = '',
  model = '',
  onChangeMake,
  onChangeModel,
  required = true,
  disabled = false,
}) {
  return (
    <>
      <BrandSelect
        value={make}
        onChange={onChangeMake}
        onSelectBrand={() => {
          // Quando seleciona a marca, pode limpar modelo se o anterior for de outra marca
        }}
        required={required}
        disabled={disabled}
      />
      <ModelSelect
        brand={make}
        value={model}
        onChange={onChangeModel}
        onSelectBrand={onChangeMake}
        required={required}
        disabled={disabled}
      />
    </>
  );
}

