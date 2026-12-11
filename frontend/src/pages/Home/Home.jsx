import { useState, useEffect } from 'react'
import Header from '../../components/Header/Header'
import ExploreMenu from '../../components/ExploreMenu/ExploreMenu'
import FoodDisplay from '../../components/FoodDisplay/FoodDisplay'
import AppDownload from '../../components/AppDownload/AppDownload'
import { useSearchParams } from 'react-router-dom'

const Home = () => {

  const [category,setCategory] = useState("All")
  const [searchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '')
  const [locationQuery, setLocationQuery] = useState(searchParams.get('loc') || '')

  // keep state in sync with URL query params (so navbar-embedded search updates Home)
  useEffect(() => {
    setSearchQuery(searchParams.get('q') || '')
    setLocationQuery(searchParams.get('loc') || '')
  }, [searchParams])

  return (
    <>
      <Header/>
      <ExploreMenu setCategory={setCategory} category={category}/>
      <FoodDisplay category={category} searchQuery={searchQuery} locationQuery={locationQuery} />
      <AppDownload/>
    </>
  )
}

export default Home
