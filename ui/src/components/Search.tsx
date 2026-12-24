import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import SearchInput from './SearchInput';

const Search = ({ initialSearch }: { initialSearch?: string }) => {
  const navigate = useNavigate();

  const [isLoading, setIsLoading] = useState(false);

  const { register, handleSubmit, setFocus } = useForm({
    resolver: zodResolver(z.object({ searchText: z.string() })),
    defaultValues: { searchText: initialSearch ?? '' },
  });

  useEffect(() => setFocus('searchText'), []);
  useEffect(() => setIsLoading(false), [initialSearch]);

  const onSubmit = handleSubmit((values) => {
    const searchText = values.searchText.trim().toLowerCase();
    if (searchText && searchText !== initialSearch) {
      setIsLoading(true);
      navigate({
        to: '/$',
        params: { _splat: searchText },
      });
    }
  });

  return (
    <>
      <form className="flex items-center gap-4" onSubmit={onSubmit}>
        <SearchInput {...register('searchText')} />
        <button className="cursor-pointer" type="submit">
          <img
            className="h-8 w-8 text-twitch"
            src={isLoading ? '/assets/loading.svg' : '/assets/next.svg'}
            alt="Submit"
          />
        </button>
      </form>
    </>
  );
};

export default Search;
