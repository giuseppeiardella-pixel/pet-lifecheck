import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '@/src/api';

type Pet = {
  id: string;
  name: string;
  species: 'cane' | 'gatto' | 'altro';
  breed?: string;
  birth_date?: string;
  weight_kg?: number;
  gender?: 'maschio' | 'femmina';
  photo_base64?: string;
  notes?: string;
};

type PetState = {
  pets: Pet[];
  selected: Pet | null;
  loading: boolean;
  selectPet: (id: string) => void;
  refresh: () => Promise<void>;
};

const PetContext = createContext<PetState | null>(null);

export function PetProvider({ children }: { children: React.ReactNode }) {
  const [pets, setPets] = useState<Pet[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const list = await api.listPets();
      setPets(list);
      if (list.length > 0 && !list.find((p) => p.id === selectedId)) {
        setSelectedId(list[0].id);
      } else if (list.length === 0) {
        setSelectedId(null);
      }
    } catch (e) {
      console.warn('listPets failed', e);
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selected = pets.find((p) => p.id === selectedId) || null;

  return (
    <PetContext.Provider value={{ pets, selected, loading, selectPet: setSelectedId, refresh }}>
      {children}
    </PetContext.Provider>
  );
}

export function usePets() {
  const ctx = useContext(PetContext);
  if (!ctx) throw new Error('usePets must be inside PetProvider');
  return ctx;
}
